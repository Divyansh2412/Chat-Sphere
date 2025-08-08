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
        conversation: conversations,
        otherUser: users,
        lastMessage: messages,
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
      .innerJoin(
        conversationParticipants as typeof conversationParticipants & { alias: "other_participant" },
        and(
          eq((conversationParticipants as any).conversationId, conversations.id),
          sql`${(conversationParticipants as any).user_id} != ${userId}`
        )
      )
      .innerJoin(users, eq(users.id, (conversationParticipants as any).userId))
      .leftJoin(
        messages,
        and(
          eq(messages.conversationId, conversations.id),
          sql`${messages.id} = (
            SELECT m.id FROM ${messages} m
            WHERE m.conversation_id = ${conversations.id}
            ORDER BY m.created_at DESC
            LIMIT 1
          )`
        )
      )
      .where(
        sql`EXISTS (
          SELECT 1 FROM ${conversationParticipants} cp
          WHERE cp.conversation_id = ${conversations.id}
          AND cp.user_id = ${userId}
        )`
      )
      .orderBy(desc(sql`COALESCE(${messages.createdAt}, ${conversations.createdAt})`));

    return userConversations.map(row => ({
      ...row.conversation,
      otherUser: row.otherUser,
      lastMessage: row.lastMessage,
      unreadCount: row.unreadCount,
    }));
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
}

export const storage = new DatabaseStorage();
