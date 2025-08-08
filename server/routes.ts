import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { WebSocketServer, WebSocket } from "ws";
import { storage } from "./storage";
import { setupAuth, isAuthenticated } from "./replitAuth";
import { insertMessageSchema } from "@shared/schema";
import { z } from "zod";

interface AuthenticatedRequest extends Request {
  user?: any;
}

interface ExtendedWebSocket extends WebSocket {
  userId?: string;
}

export async function registerRoutes(app: Express): Promise<Server> {
  // Auth middleware
  await setupAuth(app);

  // Auth routes
  app.get('/api/auth/user', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }
      
      const user = await storage.getUser(userId);
      if (!user) {
        return res.status(404).json({ message: "User not found" });
      }
      
      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  // Get user conversations
  app.get('/api/conversations', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      const conversations = await storage.getUserConversations(userId);
      res.json(conversations);
    } catch (error) {
      console.error("Error fetching conversations:", error);
      res.status(500).json({ message: "Failed to fetch conversations" });
    }
  });

  // Get conversation messages
  app.get('/api/conversations/:id/messages', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const conversationId = req.params.id;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      const messages = await storage.getConversationMessages(conversationId);
      res.json(messages);
    } catch (error) {
      console.error("Error fetching messages:", error);
      res.status(500).json({ message: "Failed to fetch messages" });
    }
  });

  // Create or get direct conversation with another user
  app.post('/api/conversations/direct', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const { otherUserId } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      if (!otherUserId) {
        return res.status(400).json({ message: "Other user ID is required" });
      }

      const conversation = await storage.getOrCreateDirectConversation(userId, otherUserId);
      res.json(conversation);
    } catch (error) {
      console.error("Error creating/getting conversation:", error);
      res.status(500).json({ message: "Failed to create/get conversation" });
    }
  });

  // Mark conversation as read
  app.put('/api/conversations/:id/read', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const conversationId = req.params.id;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      await storage.markConversationAsRead(conversationId, userId);
      res.json({ success: true });
    } catch (error) {
      console.error("Error marking conversation as read:", error);
      res.status(500).json({ message: "Failed to mark conversation as read" });
    }
  });

  // Search users
  app.get('/api/users/search', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const query = req.query.q as string;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      if (!query || query.length < 2) {
        return res.json([]);
      }

      const users = await storage.searchUsers(query, userId);
      res.json(users);
    } catch (error) {
      console.error("Error searching users:", error);
      res.status(500).json({ message: "Failed to search users" });
    }
  });

  // Add new contact
  app.post('/api/contacts/add', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const { name, phoneNumber } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      if (!name || !phoneNumber) {
        return res.status(400).json({ message: "Name and phone number are required" });
      }

      // Create the new contact user
      const newContact = await storage.createContact({ name, phoneNumber });
      
      // Create a direct conversation with the new contact
      const conversation = await storage.getOrCreateDirectConversation(userId, newContact.id);
      
      res.json(conversation);
    } catch (error) {
      console.error("Error adding contact:", error);
      res.status(500).json({ message: "Failed to add contact" });
    }
  });

  // Update user profile image
  app.put('/api/user/profile-image', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const { imageUrl } = req.body;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      if (!imageUrl) {
        return res.status(400).json({ message: "Image URL is required" });
      }

      const updatedUser = await storage.updateUserProfileImage(userId, imageUrl);
      res.json(updatedUser);
    } catch (error) {
      console.error("Error updating profile image:", error);
      res.status(500).json({ message: "Failed to update profile image" });
    }
  });

  // Search users
  app.get('/api/users/search', isAuthenticated, async (req: AuthenticatedRequest, res: Response) => {
    try {
      const userId = req.user?.claims?.sub;
      const query = req.query.q as string;

      if (!userId) {
        return res.status(401).json({ message: "User ID not found" });
      }

      if (!query || query.trim().length < 2) {
        return res.status(400).json({ message: "Search query must be at least 2 characters" });
      }

      const users = await storage.searchUsers(query.trim(), userId);
      res.json(users);
    } catch (error) {
      console.error("Error searching users:", error);
      res.status(500).json({ message: "Failed to search users" });
    }
  });

  const httpServer = createServer(app);

  // WebSocket setup
  const wss = new WebSocketServer({ 
    server: httpServer, 
    path: '/ws',
    verifyClient: (info: any) => {
      // Basic verification - in production you'd want to verify the session
      return true;
    }
  });

  wss.on('connection', (ws: ExtendedWebSocket, req) => {
    console.log('WebSocket connection established');

    ws.on('message', async (data) => {
      try {
        const message = JSON.parse(data.toString());
        
        switch (message.type) {
          case 'authenticate':
            ws.userId = message.userId;
            console.log(`User ${message.userId} authenticated via WebSocket`);
            break;

          case 'send_message':
            const { conversationId, content, senderId } = message;
            
            // Validate message data
            const validatedMessage = insertMessageSchema.parse({
              conversationId,
              content,
              senderId,
            });

            // Save message to database
            const newMessage = await storage.createMessage(validatedMessage);
            const messageWithSender = {
              ...newMessage,
              sender: await storage.getUser(senderId),
            };

            // Broadcast to all connected clients in the conversation
            wss.clients.forEach((client: ExtendedWebSocket) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                  type: 'new_message',
                  message: messageWithSender,
                }));
              }
            });

            // Mark message as delivered for sender
            setTimeout(async () => {
              await storage.markMessageAsDelivered(newMessage.id);
              
              // Notify sender of delivery
              wss.clients.forEach((client: ExtendedWebSocket) => {
                if (client.readyState === WebSocket.OPEN && client.userId === senderId) {
                  client.send(JSON.stringify({
                    type: 'message_delivered',
                    messageId: newMessage.id,
                  }));
                }
              });
            }, 500);
            break;

          case 'mark_read':
            const { messageId } = message;
            await storage.markMessageAsRead(messageId);
            
            // Notify all clients that message was read
            wss.clients.forEach((client: ExtendedWebSocket) => {
              if (client.readyState === WebSocket.OPEN) {
                client.send(JSON.stringify({
                  type: 'message_read',
                  messageId,
                }));
              }
            });
            break;

          case 'typing':
            const { conversationId: typingConversationId, isTyping } = message;
            
            // Broadcast typing indicator to other users in conversation
            wss.clients.forEach((client: ExtendedWebSocket) => {
              if (client.readyState === WebSocket.OPEN && client.userId !== ws.userId) {
                client.send(JSON.stringify({
                  type: 'typing_indicator',
                  conversationId: typingConversationId,
                  userId: ws.userId,
                  isTyping,
                }));
              }
            });
            break;
        }
      } catch (error) {
        console.error('WebSocket message error:', error);
        ws.send(JSON.stringify({
          type: 'error',
          message: 'Invalid message format or processing error',
        }));
      }
    });

    ws.on('close', () => {
      console.log(`WebSocket connection closed for user ${ws.userId}`);
    });

    ws.on('error', (error) => {
      console.error('WebSocket error:', error);
    });
  });

  return httpServer;
}
