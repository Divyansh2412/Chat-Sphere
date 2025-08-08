import { CheckCheck, Check } from 'lucide-react';
import { cn } from '@/lib/utils';
import type { Message, User } from '@shared/schema';

interface MessageBubbleProps {
  message: Message & { sender: User };
  isFromCurrentUser: boolean;
}

export default function MessageBubble({ message, isFromCurrentUser }: MessageBubbleProps) {
  const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const getStatusIcon = () => {
    if (!isFromCurrentUser) return null;
    
    if (message.readAt) {
      return <CheckCheck className="h-3 w-3 text-blue-500" />;
    } else if (message.deliveredAt) {
      return <CheckCheck className="h-3 w-3 text-whatsapp-gray" />;
    } else {
      return <Check className="h-3 w-3 text-whatsapp-gray" />;
    }
  };

  return (
    <div className={cn("flex", isFromCurrentUser ? "justify-end" : "justify-start")}>
      <div className="max-w-xs lg:max-w-md">
        <div
          className={cn(
            "rounded-lg p-3 shadow-sm",
            isFromCurrentUser
              ? "bg-whatsapp-bubble-sent rounded-tr-sm"
              : "bg-white rounded-tl-sm"
          )}
        >
          <p className="text-whatsapp-dark text-sm whitespace-pre-wrap break-words">
            {message.content}
          </p>
          
          <div className={cn(
            "flex items-center mt-1",
            isFromCurrentUser ? "justify-end space-x-1" : "justify-between"
          )}>
            <span className="text-xs text-whatsapp-gray">
              {formatTime(message.createdAt?.toString() || new Date().toISOString())}
            </span>
            {getStatusIcon()}
          </div>
        </div>
      </div>
    </div>
  );
}
