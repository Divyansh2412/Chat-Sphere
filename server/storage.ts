import {
  users,
  conversations,
  conversationParticipants,
  messages,
  type User,
  type UpsertUser,
  type Conversation,
  type InsertConversation,
  type Message,
  type InsertMessage,
  type ConversationParticipant,
  type InsertConversationParticipant,
} from "@shared/schema";
import { db } from "./db";
import { eq, desc, and, or, sql } from "drizzle-orm";

// Interface for storage operations
export interface IStorage {
  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.
  getUser(id: string): Promise<User | undefined>;
  upsertUser(user: UpsertUser): Promise<User>;
  updateUserProfileImage(userId: string, imageUrl: string): Promise<User>;
  searchUsers(query: string, currentUserId: string): Promise<User[]>;
  
  // Conversation operations
  createConversation(conversation: InsertConversation): Promise<Conversation>;
  getConversation(id: string): Promise<Conversation | undefined>;
  getUserConversations(userId: string): Promise<Array<Conversation & { 
    otherUser: User; 
    lastMessage: Message | null;
    unreadCount: number;
  }>>;
  
  // Message operations
  createMessage(message: InsertMessage): Promise<Message>;
  getConversationMessages(conversationId: string): Promise<Array<Message & { sender: User }>>;
  markMessageAsDelivered(messageId: string): Promise<void>;
  markMessageAsRead(messageId: string): Promise<void>;
  markConversationAsRead(conversationId: string, userId: string): Promise<void>;
  
  // Participant operations
  addParticipant(participant: InsertConversationParticipant): Promise<ConversationParticipant>;
  getOrCreateDirectConversation(userId1: string, userId2: string): Promise<Conversation>;
}

export class DatabaseStorage implements IStorage {
  // User operations
  // (IMPORTANT) these user operations are mandatory for Replit Auth.

  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user;
  }

  async upsertUser(userData: UpsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(userData)
      .onConflictDoUpdate({
        target: users.id,
        set: {
          ...userData,
          updatedAt: new Date(),
        },
      })
      .returning();
    return user;
  }

  async updateUserProfileImage(userId: string, imageUrl: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        profileImageUrl: imageUrl,
        updatedAt: new Date()
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async searchUsers(query: string, currentUserId: string): Promise<User[]> {
    const searchTerm = `%${query.toLowerCase()}%`;
    return await db
      .select()
      .from(users)
      .where(
        and(
          sql`${users.id} != ${currentUserId}`,
          or(
            sql`LOWER(${users.firstName}) LIKE ${searchTerm}`,
            sql`LOWER(${users.lastName}) LIKE ${searchTerm}`,
            sql`LOWER(${users.email}) LIKE ${searchTerm}`
          )
        )
      )
      .limit(20);
  }

  // Conversation operations
  async createConversation(conversationData: InsertConversation): Promise<Conversation> {
    const [conversation] = await db
      .insert(conversations)
      .values(conversationData)
      .returning();
    return conversation;
  }

  async getConversation(id: string): Promise<Conversation | undefined> {
    const [conversation] = await db
      .select()
      .from(conversations)
      .where(eq(conversations.id, id));
    return conversation;
  }

  async getUserConversations(userId: string): Promise<Array<Conversation & { 
    otherUser: User; 
    lastMessage: Message | null;
    unreadCount: number;
  }>> {
    const userConversations = await db
      .select({
        id: conversations.id,
        createdAt: conversations.createdAt,
        updatedAt: conversations.updatedAt,
        otherUserId: sql<string>`
          (SELECT cp2.user_id 
           FROM ${conversationParticipants} cp2 
           WHERE cp2.conversation_id = ${conversations.id} 
           AND cp2.user_id != ${userId} 
           LIMIT 1)
        `,
        lastMessageId: sql<string | null>`
          (SELECT m.id FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        lastMessageContent: sql<string | null>`
          (SELECT m.content FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        lastMessageCreatedAt: sql<string | null>`
          (SELECT m.created_at FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        lastMessageSenderId: sql<string | null>`
          (SELECT m.sender_id FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        lastMessageDeliveredAt: sql<string | null>`
          (SELECT m.delivered_at FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        lastMessageReadAt: sql<string | null>`
          (SELECT m.read_at FROM ${messages} m
           WHERE m.conversation_id = ${conversations.id}
           ORDER BY m.created_at DESC
           LIMIT 1)
        `,
        unreadCount: sql<number>`
          COALESCE(
            (SELECT COUNT(*)::int 
             FROM ${messages} m2 
             WHERE m2.conversation_id = ${conversations.id}
             AND m2.sender_id != ${userId}
             AND m2.read_at IS NULL), 
            0
          )
        `,
      })
      .from(conversations)
      .innerJoin(conversationParticipants, eq(conversationParticipants.conversationId, conversations.id))
      .where(eq(conversationParticipants.userId, userId))
      .orderBy(desc(sql`COALESCE(
        (SELECT m.created_at FROM ${messages} m
         WHERE m.conversation_id = ${conversations.id}
         ORDER BY m.created_at DESC
         LIMIT 1),
        ${conversations.createdAt}
      )`));

    // Get other users for each conversation
    const conversationResults = [];
    for (const row of userConversations) {
      if (!row.otherUserId) continue;
      
      const otherUser = await this.getUser(row.otherUserId);
      if (!otherUser) continue;

      const lastMessage = row.lastMessageId ? {
        id: row.lastMessageId,
        conversationId: row.id,
        senderId: row.lastMessageSenderId!,
        content: row.lastMessageContent!,
        createdAt: row.lastMessageCreatedAt,
        deliveredAt: row.lastMessageDeliveredAt,
        readAt: row.lastMessageReadAt,
      } : null;

      conversationResults.push({
        id: row.id,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
        otherUser,
        lastMessage,
        unreadCount: row.unreadCount,
      });
    }

    return conversationResults;
  }

  // Message operations
  async createMessage(messageData: InsertMessage): Promise<Message> {
    const [message] = await db
      .insert(messages)
      .values(messageData)
      .returning();
    return message;
  }

  async getConversationMessages(conversationId: string): Promise<Array<Message & { sender: User }>> {
    const conversationMessages = await db
      .select({
        message: messages,
        sender: users,
      })
      .from(messages)
      .innerJoin(users, eq(users.id, messages.senderId))
      .where(eq(messages.conversationId, conversationId))
      .orderBy(messages.createdAt);

    return conversationMessages.map(row => ({
      ...row.message,
      sender: row.sender,
    }));
  }

  async markMessageAsDelivered(messageId: string): Promise<void> {
    await db
      .update(messages)
      .set({ deliveredAt: new Date() })
      .where(eq(messages.id, messageId));
  }

  async markMessageAsRead(messageId: string): Promise<void> {
    await db
      .update(messages)
      .set({ readAt: new Date() })
      .where(eq(messages.id, messageId));
  }

  async markConversationAsRead(conversationId: string, userId: string): Promise<void> {
    await db
      .update(messages)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(messages.conversationId, conversationId),
          sql`${messages.senderId} != ${userId}`,
          sql`${messages.readAt} IS NULL`
        )
      );
  }

  // Participant operations
  async addParticipant(participantData: InsertConversationParticipant): Promise<ConversationParticipant> {
    const [participant] = await db
      .insert(conversationParticipants)
      .values(participantData)
      .returning();
    return participant;
  }

  async getOrCreateDirectConversation(userId1: string, userId2: string): Promise<Conversation> {
    // First try to find existing conversation
    const existingConversation = await db
      .select({ conversation: conversations })
      .from(conversations)
      .innerJoin(conversationParticipants, eq(conversationParticipants.conversationId, conversations.id))
      .where(
        and(
          sql`EXISTS (
            SELECT 1 FROM ${conversationParticipants} cp1
            WHERE cp1.conversation_id = ${conversations.id}
            AND cp1.user_id = ${userId1}
          )`,
          sql`EXISTS (
            SELECT 1 FROM ${conversationParticipants} cp2
            WHERE cp2.conversation_id = ${conversations.id}
            AND cp2.user_id = ${userId2}
          )`,
          sql`(
            SELECT COUNT(*) FROM ${conversationParticipants} cp
            WHERE cp.conversation_id = ${conversations.id}
          ) = 2`
        )
      )
      .limit(1);

    if (existingConversation.length > 0) {
      return existingConversation[0].conversation;
    }

    // Create new conversation
    const newConversation = await this.createConversation({});
    
    // Add participants
    await this.addParticipant({
      conversationId: newConversation.id,
      userId: userId1,
    });
    
    await this.addParticipant({
      conversationId: newConversation.id,
      userId: userId2,
    });

    return newConversation;
  }

  async updateUserProfileImage(userId: string, imageUrl: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        profileImageUrl: imageUrl,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId))
      .returning();
    return user;
  }

  async searchUsers(query: string, currentUserId: string): Promise<User[]> {
    const searchResults = await db
      .select()
      .from(users)
      .where(
        and(
          sql`${users.id} != ${currentUserId}`,
          or(
            sql`LOWER(${users.firstName}) LIKE LOWER(${'%' + query + '%'})`,
            sql`LOWER(${users.lastName}) LIKE LOWER(${'%' + query + '%'})`,
            sql`LOWER(${users.email}) LIKE LOWER(${'%' + query + '%'})`
          )
        )
      )
      .limit(20);
    
    return searchResults;
  }
}

export const storage = new DatabaseStorage();
