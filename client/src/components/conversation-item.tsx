import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { CheckCheck, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Conversation, Message, User } from '@shared/schema';

interface ConversationWithDetails extends Conversation {
  otherUser: User;
  lastMessage: Message | null;
  unreadCount: number;
}

interface ConversationItemProps {
  conversation: ConversationWithDetails;
  isSelected: boolean;
  onClick: () => void;
  getUserDisplayName: (user: User) => string;
  getUserInitials: (user: User) => string;
}

export default function ConversationItem({ 
  conversation, 
  isSelected, 
  onClick,
  getUserDisplayName,
  getUserInitials
}: ConversationItemProps) {
  const formatTime = (date: string | null) => {
    if (!date) return '';
    
    const messageDate = new Date(date);
    const now = new Date();
    const diffInHours = Math.abs(now.getTime() - messageDate.getTime()) / 36e5;
    
    if (diffInHours < 24) {
      return messageDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } else if (diffInHours < 24 * 7) {
      return messageDate.toLocaleDateString([], { weekday: 'short' });
    } else {
      return messageDate.toLocaleDateString([], { month: 'short', day: 'numeric' });
    }
  };

  const getMessageStatusIcon = (message: Message | null) => {
    if (!message) return null;
    
    if (message.readAt) {
      return <CheckCheck className="h-3 w-3 text-blue-500" />;
    } else if (message.deliveredAt) {
      return <CheckCheck className="h-3 w-3 text-whatsapp-gray" />;
    } else {
      return <Check className="h-3 w-3 text-whatsapp-gray" />;
    }
  };

  return (
    <div
      className={cn(
        "hover:bg-whatsapp-light border-b border-gray-100 cursor-pointer transition-colors",
        isSelected && "bg-whatsapp-light"
      )}
      onClick={onClick}
    >
      <div className="flex items-center p-3 space-x-3">
        <Avatar className="h-12 w-12 flex-shrink-0">
          <AvatarImage src={conversation.otherUser.profileImageUrl || undefined} alt={getUserDisplayName(conversation.otherUser)} />
          <AvatarFallback className="bg-whatsapp-primary text-white">
            {getUserInitials(conversation.otherUser)}
          </AvatarFallback>
        </Avatar>
        
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-center">
            <h3 className="font-medium text-whatsapp-dark truncate">
              {getUserDisplayName(conversation.otherUser)}
            </h3>
            <span className="text-xs text-whatsapp-gray">
              {formatTime(conversation.lastMessage?.createdAt?.toString() || null)}
            </span>
          </div>
          
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-1 flex-1 min-w-0">
              {conversation.lastMessage && getMessageStatusIcon(conversation.lastMessage)}
              <p className="text-sm text-whatsapp-gray truncate">
                {conversation.lastMessage?.content || 'No messages yet'}
              </p>
            </div>
            
            {conversation.unreadCount > 0 && (
              <Badge className="bg-whatsapp-primary text-white text-xs rounded-full px-2 py-1 min-w-5 text-center ml-2">
                {conversation.unreadCount}
              </Badge>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
