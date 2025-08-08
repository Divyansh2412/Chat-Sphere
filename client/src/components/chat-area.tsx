import { useState, useRef, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import MessageBubble from './message-bubble';
import { useSocket } from '@/hooks/useSocket';
import { ArrowLeft, Video, Phone, MoreVertical, Paperclip, Send, Smile } from 'lucide-react';
import type { Conversation, Message, User } from '@shared/schema';

interface ConversationWithDetails extends Conversation {
  otherUser: User;
  lastMessage: Message | null;
  unreadCount: number;
}

interface ChatAreaProps {
  conversation: ConversationWithDetails;
  messages: (Message & { sender: User })[];
  currentUser: User;
  onBack: () => void;
}

export default function ChatArea({ 
  conversation, 
  messages, 
  currentUser, 
  onBack 
}: ChatAreaProps) {
  const [messageInput, setMessageInput] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<NodeJS.Timeout>();
  const { sendMessage, sendTypingIndicator, typingUsers } = useSocket();

  // Auto scroll to bottom when new messages arrive
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const getUserInitials = (user: User) => {
    const firstName = user.firstName || '';
    const lastName = user.lastName || '';
    return (firstName.charAt(0) + lastName.charAt(0)).toUpperCase() || user.email?.charAt(0).toUpperCase() || '?';
  };

  const getUserDisplayName = (user: User) => {
    if (user.firstName && user.lastName) {
      return `${user.firstName} ${user.lastName}`;
    }
    if (user.firstName) return user.firstName;
    if (user.lastName) return user.lastName;
    return user.email || 'Unknown User';
  };

  const handleSendMessage = () => {
    const content = messageInput.trim();
    if (!content) return;

    const success = sendMessage(conversation.id, content);
    if (success) {
      setMessageInput('');
      // Stop typing indicator
      if (isTyping) {
        sendTypingIndicator(conversation.id, false);
        setIsTyping(false);
      }
    }
  };

  const handleKeyPress = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setMessageInput(value);

    // Handle typing indicator
    if (value.trim() && !isTyping) {
      setIsTyping(true);
      sendTypingIndicator(conversation.id, true);
    } else if (!value.trim() && isTyping) {
      setIsTyping(false);
      sendTypingIndicator(conversation.id, false);
    }

    // Clear existing timeout
    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Set new timeout to stop typing indicator
    if (value.trim()) {
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false);
        sendTypingIndicator(conversation.id, false);
      }, 1000);
    }
  };

  // Filter messages for this conversation
  const conversationMessages = messages.filter(msg => msg.conversationId === conversation.id);

  return (
    <div className="flex flex-col h-screen">
      {/* Chat Header */}
      <div className="bg-whatsapp-light p-4 border-b border-gray-200 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Button 
            variant="ghost" 
            size="sm" 
            className="md:hidden h-8 w-8 p-0 hover:bg-gray-100"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4 text-whatsapp-gray" />
          </Button>
          
          <Avatar className="h-10 w-10">
            <AvatarImage src={conversation.otherUser.profileImageUrl || undefined} alt={getUserDisplayName(conversation.otherUser)} />
            <AvatarFallback className="bg-whatsapp-primary text-white">
              {getUserInitials(conversation.otherUser)}
            </AvatarFallback>
          </Avatar>
          
          <div>
            <h2 className="font-medium text-whatsapp-dark">
              {getUserDisplayName(conversation.otherUser)}
            </h2>
            <p className="text-sm text-whatsapp-gray">
              {typingUsers.size > 0 ? 'typing...' : 'online'}
            </p>
          </div>
        </div>
        
        <div className="flex items-center space-x-4 text-whatsapp-gray">
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
            <Video className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
            <Phone className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
            <MoreVertical className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {/* Messages Container */}
      <div 
        className="flex-1 overflow-y-auto p-4 space-y-4 bg-whatsapp-chat"
        style={{ 
          backgroundImage: `url("data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48ZGVmcz48cGF0dGVybiBpZD0id2hhdHNhcHAtYmciIHBhdHRlcm5Vbml0cz0idXNlclNwYWNlT25Vc2UiIHdpZHRoPSIzMDAiIGhlaWdodD0iMzAwIj48cmVjdCB3aWR0aD0iMzAwIiBoZWlnaHQ9IjMwMCIgZmlsbD0iI2U1ZGRkNSIvPjxjaXJjbGUgY3g9IjE1IiBjeT0iMTUiIHI9IjEuNSIgZmlsbD0iI2RkY2NiZCIgb3BhY2l0eT0iMC4zIi8+PC9wYXR0ZXJuPjwvZGVmcz48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSJ1cmwoI3doYXRzYXBwLWJnKSIvPjwvc3ZnPg==")` 
        }}
      >
        {conversationMessages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center mb-4 opacity-50">
              <svg className="w-8 h-8 text-whatsapp-gray" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.49 1.32 5.02L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2M8.53 7.33c.16 0 .31 0 .45.01.14 0 .29-.05.43.33.18.47 1.17 2.84 1.27 3.04.11.2.18.43.04.7-.13.26-.2.42-.4.65-.2.23-.42.51-.6.68-.2.19-.41.4-.18.78.24.37 1.07 1.76 2.29 2.85 1.57 1.4 2.9 1.84 3.31 2.04.41.2.65.17.89-.1.24-.26.98-1.14 1.24-1.53.26-.4.52-.33.87-.2.36.14 2.29 1.08 2.68 1.27.4.2.67.29.77.45.1.16.1.93-.24 1.82-.35.9-2.07 1.75-2.84 1.86-.77.1-1.74.06-2.83-.73-.65-.48-1.49-1.06-2.61-2.33C9.58 16.64 8.5 14.77 8.5 13.2c0-1.18.45-2.24 1.21-3.02C10.48 9.4 11.22 8.97 12.04 8.97"/>
              </svg>
            </div>
            <p className="text-whatsapp-gray">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          conversationMessages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              isFromCurrentUser={message.senderId === currentUser.id}
            />
          ))
        )}

        {/* Typing Indicator */}
        {typingUsers.size > 0 && (
          <div className="flex justify-start">
            <div className="max-w-xs lg:max-w-md">
              <div className="bg-white rounded-lg rounded-tl-sm p-3 shadow-sm">
                <div className="flex items-center space-x-1">
                  <div className="flex space-x-1">
                    <div className="w-2 h-2 bg-whatsapp-gray rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></div>
                    <div className="w-2 h-2 bg-whatsapp-gray rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></div>
                    <div className="w-2 h-2 bg-whatsapp-gray rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
        
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input Area */}
      <div className="bg-whatsapp-light p-4 border-t border-gray-200">
        <div className="flex items-center space-x-3">
          <Button variant="ghost" size="sm" className="h-8 w-8 p-0 text-whatsapp-gray hover:text-whatsapp-dark">
            <Paperclip className="h-5 w-5" />
          </Button>
          
          <div className="flex-1 relative">
            <Input
              type="text"
              placeholder="Type a message"
              className="bg-white rounded-full py-3 px-4 pr-12 border-0 focus:ring-2 focus:ring-whatsapp-primary"
              value={messageInput}
              onChange={handleInputChange}
              onKeyPress={handleKeyPress}
            />
            <Button 
              variant="ghost" 
              size="sm" 
              className="absolute right-3 top-1/2 transform -translate-y-1/2 h-6 w-6 p-0 text-whatsapp-gray hover:text-whatsapp-dark"
            >
              <Smile className="h-4 w-4" />
            </Button>
          </div>
          
          <Button 
            onClick={handleSendMessage}
            disabled={!messageInput.trim()}
            className="bg-whatsapp-primary text-white rounded-full h-12 w-12 p-0 hover:bg-whatsapp-secondary disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Send className="h-5 w-5" />
          </Button>
        </div>
      </div>
    </div>
  );
}
