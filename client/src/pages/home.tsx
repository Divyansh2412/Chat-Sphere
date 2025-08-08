import { useState, useEffect } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useSocket } from '@/hooks/useSocket';
import { useQuery } from '@tanstack/react-query';
import { isUnauthorizedError } from '@/lib/authUtils';
import { useToast } from '@/hooks/use-toast';
import Sidebar from '@/components/sidebar';
import ChatArea from '@/components/chat-area';
import type { Conversation, Message, User } from '@shared/schema';

interface ConversationWithDetails extends Conversation {
  otherUser: User;
  lastMessage: Message | null;
  unreadCount: number;
}

export default function Home() {
  const { toast } = useToast();
  const { user, isAuthenticated, isLoading } = useAuth();
  const { messages, setMessages } = useSocket();
  const [selectedConversationId, setSelectedConversationId] = useState<string | null>(null);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(true);

  // Redirect to login if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
    }
  }, [isAuthenticated, isLoading, toast]);

  // Fetch conversations
  const { data: conversations = [], refetch: refetchConversations } = useQuery({
    queryKey: ['/api/conversations'],
    enabled: isAuthenticated && !!user,
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
      }
    },
  }) as { data: ConversationWithDetails[], refetch: () => void };

  // Fetch messages for selected conversation
  const { data: conversationMessages = [] } = useQuery({
    queryKey: ['/api/conversations', selectedConversationId, 'messages'],
    enabled: !!selectedConversationId,
    onError: (error) => {
      if (isUnauthorizedError(error as Error)) {
        toast({
          title: "Unauthorized",
          description: "You are logged out. Logging in again...",
          variant: "destructive",
        });
        setTimeout(() => {
          window.location.href = "/api/login";
        }, 500);
      }
    },
  }) as { data: (Message & { sender: User })[] };

  // Update messages when conversation changes or new messages arrive
  useEffect(() => {
    if (conversationMessages.length > 0) {
      setMessages(conversationMessages);
    }
  }, [conversationMessages, setMessages]);

  const selectedConversation = conversations.find(c => c.id === selectedConversationId);

  const handleConversationSelect = (conversationId: string) => {
    setSelectedConversationId(conversationId);
    setIsMobileSidebarOpen(false);
  };

  const handleBackToSidebar = () => {
    setIsMobileSidebarOpen(true);
    setSelectedConversationId(null);
  };

  if (isLoading || !isAuthenticated || !user) {
    return (
      <div className="min-h-screen bg-whatsapp-light flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-4 border-whatsapp-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-whatsapp-gray">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-whatsapp-light">
      {/* Sidebar */}
      <div className={`w-full md:w-80 lg:w-96 ${isMobileSidebarOpen ? 'block' : 'hidden md:block'}`}>
        <Sidebar
          user={user}
          conversations={conversations}
          selectedConversationId={selectedConversationId}
          onConversationSelect={handleConversationSelect}
        />
      </div>

      {/* Chat Area */}
      <div className={`flex-1 ${isMobileSidebarOpen ? 'hidden md:flex' : 'flex'} flex-col`}>
        {selectedConversation ? (
          <ChatArea
            conversation={selectedConversation}
            messages={messages}
            currentUser={user}
            onBack={handleBackToSidebar}
          />
        ) : (
          <div className="flex-1 flex items-center justify-center bg-whatsapp-chat">
            <div className="text-center space-y-4">
              <div className="w-20 h-20 bg-whatsapp-primary rounded-full flex items-center justify-center mx-auto opacity-20">
                <svg className="w-10 h-10 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.49 1.32 5.02L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2M8.53 7.33c.16 0 .31 0 .45.01.14 0 .29-.05.43.33.18.47 1.17 2.84 1.27 3.04.11.2.18.43.04.7-.13.26-.2.42-.4.65-.2.23-.42.51-.6.68-.2.19-.41.4-.18.78.24.37 1.07 1.76 2.29 2.85 1.57 1.4 2.9 1.84 3.31 2.04.41.2.65.17.89-.1.24-.26.98-1.14 1.24-1.53.26-.4.52-.33.87-.2.36.14 2.29 1.08 2.68 1.27.4.2.67.29.77.45.1.16.1.93-.24 1.82-.35.9-2.07 1.75-2.84 1.86-.77.1-1.74.06-2.83-.73-.65-.48-1.49-1.06-2.61-2.33C9.58 16.64 8.5 14.77 8.5 13.2c0-1.18.45-2.24 1.21-3.02C10.48 9.4 11.22 8.97 12.04 8.97"/>
                </svg>
              </div>
              <div className="space-y-2">
                <h3 className="text-xl font-medium text-whatsapp-dark">WhatsApp Web</h3>
                <p className="text-whatsapp-gray text-sm max-w-xs">
                  Select a conversation to start messaging
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
