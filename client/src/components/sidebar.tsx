import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import ConversationItem from './conversation-item';
import ProfileSettings from './profile-settings';
import ContactSearch from './contact-search';
import AddContact from './add-contact';
import { Search, MessageCircle, MoreVertical } from 'lucide-react';
import type { User, Conversation, Message } from '@shared/schema';

interface ConversationWithDetails extends Conversation {
  otherUser: User;
  lastMessage: Message | null;
  unreadCount: number;
}

interface SidebarProps {
  user: User;
  conversations: ConversationWithDetails[];
  selectedConversationId: string | null;
  onConversationSelect: (conversationId: string) => void;
}

export default function Sidebar({ 
  user, 
  conversations, 
  selectedConversationId, 
  onConversationSelect 
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const handleConversationCreated = (conversationId: string) => {
    onConversationSelect(conversationId);
  };

  const filteredConversations = conversations.filter(conversation =>
    conversation.otherUser.firstName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conversation.otherUser.lastName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    conversation.otherUser.email?.toLowerCase().includes(searchQuery.toLowerCase())
  );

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

  return (
    <div className="bg-white border-r border-gray-200 flex flex-col h-screen">
      {/* Header */}
      <div className="bg-whatsapp-light p-4 border-b border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Avatar className="h-10 w-10">
              <AvatarImage src={user.profileImageUrl || undefined} alt="User" />
              <AvatarFallback className="bg-whatsapp-primary text-white">
                {getUserInitials(user)}
              </AvatarFallback>
            </Avatar>
          </div>
          <div className="flex items-center space-x-2 text-whatsapp-gray">
            <AddContact onContactAdded={handleConversationCreated} />
            <ContactSearch currentUser={user} onConversationCreated={handleConversationCreated} />
            <ProfileSettings user={user} />
            <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
              <MoreVertical className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </div>

      {/* Search */}
      <div className="p-3 bg-white border-b border-gray-200">
        <div className="relative">
          <Input
            type="text"
            placeholder="Search or start new chat"
            className="bg-whatsapp-light border-0 rounded-lg py-2 pl-10 pr-4 text-sm focus:ring-2 focus:ring-whatsapp-primary focus:bg-white"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-whatsapp-gray h-4 w-4" />
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto">
        {filteredConversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-center px-4">
            <div className="w-16 h-16 bg-whatsapp-light rounded-full flex items-center justify-center mb-4">
              <MessageCircle className="h-8 w-8 text-whatsapp-gray" />
            </div>
            <h3 className="text-whatsapp-dark font-medium mb-2">No conversations yet</h3>
            <p className="text-whatsapp-gray text-sm">
              {searchQuery ? 'No conversations match your search.' : 'Start a new conversation to get started.'}
            </p>
          </div>
        ) : (
          filteredConversations.map((conversation) => (
            <ConversationItem
              key={conversation.id}
              conversation={conversation}
              isSelected={selectedConversationId === conversation.id}
              onClick={() => onConversationSelect(conversation.id)}
              getUserDisplayName={getUserDisplayName}
              getUserInitials={getUserInitials}
            />
          ))
        )}
      </div>
    </div>
  );
}
