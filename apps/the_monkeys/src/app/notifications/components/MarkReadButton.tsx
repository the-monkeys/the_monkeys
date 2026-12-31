import { useState } from 'react';

import Icon from '@/components/icon';
import { queryKeys } from '@/lib/queryKeys';
import axiosInstance from '@/services/api/axiosInstance';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@the-monkeys/ui/atoms/button';
import { toast } from '@the-monkeys/ui/hooks/use-toast';

export const MarkReadButton = () => {
  const queryClient = useQueryClient();
  const [loading, setLoading] = useState(false);

  const onMarkRead = async () => {
    setLoading(true);
    try {
      await axiosInstance.post('/notification/frn/read-all');
      toast({
        variant: 'success',
        title: 'Success',
        description: 'Notifications marked as read.',
      });
      const key = queryKeys.notifications.list();
      queryClient.setQueriesData(
        {
          queryKey: key,
          predicate: (query) =>
            query.queryKey[2] === 'unread' && query.getObserversCount() > 0,
        },
        null
      );
      void queryClient.invalidateQueries({ queryKey: key });
    } catch {
      toast({
        variant: 'error',
        title: 'Error',
        description: 'Could not mark notifications as read.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Button
      size='sm'
      variant='outline'
      disabled={loading}
      onClick={onMarkRead}
      className='rounded-full'
    >
      <Icon name='RiCheck' size={18} className='mr-1' /> Mark all as read
    </Button>
  );
};
