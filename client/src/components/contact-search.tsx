import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { UserPlus, Search, MessageCircle } from 'lucide-react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiRequest } from '@/lib/queryClient';
import { useToast } from '@/hooks/use-toast';
import { isUnauthorizedError } from '@/lib/authUtils';
import type { User } from '@shared/schema';

interface ContactSearchProps {
  currentUser: User;
  onConversationCreated?: (conversationId: string) => void;
}

export default function ContactSearch({ currentUser, onConversationCreated }: ContactSearchProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: searchResults = [], isLoading: isSearching } = useQuery({
    queryKey: ['/api/users/search', searchQuery],
    enabled: searchQuery.length >= 2,
    retry: false,
  }) as { data: User[], isLoading: boolean };

  const createConversationMutation = useMutation({
    mutationFn: async (otherUserId: string) => {
      return await apiRequest('/api/conversations/direct', {
        method: 'POST',
        body: JSON.stringify({ otherUserId }),
        headers: {
          'Content-Type': 'application/json',
        },
      });
    },
    onSuccess: (conversation) => {
      queryClient.invalidateQueries({ queryKey: ['/api/conversations'] });
      setIsOpen(false);
      setSearchQuery('');
      onConversationCreated?.(conversation.id);
      toast({
        title: "Conversation Started",
        description: "You can now start messaging this contact.",
      });
    },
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
        return;
      }
      toast({
        title: "Error",
        description: "Failed to start conversation. Please try again.",
        variant: "destructive",
      });
    },
  });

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

  const handleStartConversation = (user: User) => {
    createConversationMutation.mutate(user.id);
  };

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 w-8 p-0 hover:bg-gray-100">
          <UserPlus className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle>Add New Contact</DialogTitle>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="relative">
            <Input
              type="text"
              placeholder="Search for users by name or email..."
              className="pl-10 pr-4"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-whatsapp-gray h-4 w-4" />
          </div>

          {searchQuery.length < 2 && (
            <div className="text-center py-8 text-whatsapp-gray">
              <UserPlus className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>Type at least 2 characters to search for users</p>
            </div>
          )}

          {searchQuery.length >= 2 && isSearching && (
            <div className="text-center py-8">
              <div className="w-8 h-8 border-4 border-whatsapp-primary border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
              <p className="text-whatsapp-gray">Searching for users...</p>
            </div>
          )}

          {searchQuery.length >= 2 && !isSearching && searchResults.length === 0 && (
            <div className="text-center py-8 text-whatsapp-gray">
              <Search className="h-12 w-12 mx-auto mb-4 opacity-50" />
              <p>No users found matching "{searchQuery}"</p>
            </div>
          )}

          {searchResults.length > 0 && (
            <div className="space-y-2 max-h-60 overflow-y-auto">
              {searchResults.map((user) => (
                <div
                  key={user.id}
                  className="flex items-center justify-between p-3 hover:bg-whatsapp-light rounded-lg transition-colors"
                >
                  <div className="flex items-center space-x-3">
                    <Avatar className="h-10 w-10">
                      <AvatarImage src={user.profileImageUrl || undefined} alt={getUserDisplayName(user)} />
                      <AvatarFallback className="bg-whatsapp-primary text-white">
                        {getUserInitials(user)}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <h3 className="font-medium text-whatsapp-dark">
                        {getUserDisplayName(user)}
                      </h3>
                      <p className="text-sm text-whatsapp-gray">{user.email}</p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => handleStartConversation(user)}
                    disabled={createConversationMutation.isPending}
                    className="bg-whatsapp-primary hover:bg-whatsapp-secondary text-white"
                  >
                    {createConversationMutation.isPending ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <>
                        <MessageCircle className="h-4 w-4 mr-2" />
                        Chat
                      </>
                    )}
                  </Button>
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}