import { useEffect, useRef, useState } from 'react';
import { useAuth } from './useAuth';
import type { Message, User } from '@shared/schema';

interface SocketMessage {
  type: 'new_message' | 'message_delivered' | 'message_read' | 'typing_indicator' | 'error';
  message?: Message & { sender: User };
  messageId?: string;
  conversationId?: string;
  userId?: string;
  isTyping?: boolean;
  error?: string;
}

export function useSocket() {
  const { user, isAuthenticated } = useAuth();
  const socketRef = useRef<WebSocket | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [messages, setMessages] = useState<(Message & { sender: User })[]>([]);
  const [typingUsers, setTypingUsers] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!isAuthenticated || !user) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    
    const socket = new WebSocket(wsUrl);
    socketRef.current = socket;

    socket.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
      
      // Authenticate with server
      socket.send(JSON.stringify({
        type: 'authenticate',
        userId: user.id,
      }));
    };

    socket.onmessage = (event) => {
      try {
        const data: SocketMessage = JSON.parse(event.data);
        
        switch (data.type) {
          case 'new_message':
            if (data.message) {
              setMessages(prev => [...prev, data.message!]);
            }
            break;
            
          case 'message_delivered':
            if (data.messageId) {
              setMessages(prev => 
                prev.map(msg => 
                  msg.id === data.messageId 
                    ? { ...msg, deliveredAt: new Date().toISOString() }
                    : msg
                )
              );
            }
            break;
            
          case 'message_read':
            if (data.messageId) {
              setMessages(prev => 
                prev.map(msg => 
                  msg.id === data.messageId 
                    ? { ...msg, readAt: new Date().toISOString() }
                    : msg
                )
              );
            }
            break;
            
          case 'typing_indicator':
            if (data.userId && data.conversationId) {
              setTypingUsers(prev => {
                const newSet = new Set(prev);
                if (data.isTyping) {
                  newSet.add(data.userId!);
                } else {
                  newSet.delete(data.userId!);
                }
                return newSet;
              });
              
              // Clear typing indicator after 3 seconds
              if (data.isTyping) {
                setTimeout(() => {
                  setTypingUsers(prev => {
                    const newSet = new Set(prev);
                    newSet.delete(data.userId!);
                    return newSet;
                  });
                }, 3000);
              }
            }
            break;
            
          case 'error':
            console.error('WebSocket error:', data.error);
            break;
        }
      } catch (error) {
        console.error('Failed to parse WebSocket message:', error);
      }
    };

    socket.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
    };

    socket.onerror = (error) => {
      console.error('WebSocket error:', error);
      setIsConnected(false);
    };

    return () => {
      socket.close();
    };
  }, [isAuthenticated, user]);

  const sendMessage = (conversationId: string, content: string) => {
    if (!socketRef.current || !user || socketRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    socketRef.current.send(JSON.stringify({
      type: 'send_message',
      conversationId,
      content,
      senderId: user.id,
    }));

    return true;
  };

  const markMessageAsRead = (messageId: string) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    socketRef.current.send(JSON.stringify({
      type: 'mark_read',
      messageId,
    }));

    return true;
  };

  const sendTypingIndicator = (conversationId: string, isTyping: boolean) => {
    if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) {
      return false;
    }

    socketRef.current.send(JSON.stringify({
      type: 'typing',
      conversationId,
      isTyping,
    }));

    return true;
  };

  return {
    isConnected,
    messages,
    typingUsers,
    sendMessage,
    markMessageAsRead,
    sendTypingIndicator,
    setMessages,
  };
}
