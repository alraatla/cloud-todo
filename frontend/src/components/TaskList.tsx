import { Fragment, useEffect, useState } from 'react';
import {
  Alert,
  Avatar,
  Box,
  CircularProgress,
  Divider,
  List,
  ListItem,
  ListItemAvatar,
  ListItemText,
  Stack,
  Typography
} from '@mui/material';
import AssignmentTurnedInIcon from '@mui/icons-material/AssignmentTurnedIn';
import EventNoteIcon from '@mui/icons-material/EventNote';
import { endpoints } from '../config';
import type { Task } from '../types';

interface TaskListProps {
  refreshToken?: number;
}

function TaskList({ refreshToken }: TaskListProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isMounted = true;
    const fetchTasks = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const response = await fetch(endpoints.tasks);
        if (!response.ok) {
          throw new Error(`Failed to load tasks. (${response.status})`);
        }
        const data: Task[] = await response.json();
        if (isMounted) {
          setTasks(data);
        }
      } catch (fetchError: unknown) {
        if (isMounted) {
          const message =
            fetchError instanceof Error ? fetchError.message : 'Unexpected error loading tasks.';
          setError(message);
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    fetchTasks();

    return () => {
      isMounted = false;
    };
  }, [refreshToken]);

  return (
    <Box component="section" aria-label="Task list" sx={{ width: '100%' }}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h5">
          Tasks
        </Typography>
        {isLoading && (
          <Stack direction="row" spacing={2} alignItems="center" justifyContent="center" py={2}>
            <CircularProgress size={24} />
            <Typography variant="body2">Loading tasks…</Typography>
          </Stack>
        )}
        {error && <Alert severity="error">{error}</Alert>}
        {!isLoading && !error && tasks.length === 0 && (
          <Alert severity="info">No tasks yet. Add your first task to get started!</Alert>
        )}
        {!isLoading && !error && tasks.length > 0 && (
          <List sx={{ width: '100%', bgcolor: 'background.paper', borderRadius: 2, boxShadow: 1 }}>
            {tasks.map((task, index) => (
              <Fragment key={task.id}>
                <ListItem alignItems="flex-start">
                  <ListItemAvatar>
                    <Avatar sx={{ bgcolor: 'primary.main' }}>
                      <AssignmentTurnedInIcon />
                    </Avatar>
                  </ListItemAvatar>
                  <ListItemText
                    primary={
                      <Typography component="span" variant="subtitle1" fontWeight={600}>
                        {task.title}
                      </Typography>
                    }
                    secondary={
                      <Stack spacing={0.5} mt={1}>
                        {task.description && (
                          <Typography component="span" variant="body2" color="text.secondary">
                            {task.description}
                          </Typography>
                        )}
                        <Stack direction="row" spacing={1} alignItems="center">
                          <EventNoteIcon fontSize="small" color="action" />
                          <Typography variant="caption" color="text.secondary">
                            {task.dueDate
                              ? new Date(task.dueDate).toLocaleString()
                              : 'No due date'}
                          </Typography>
                        </Stack>
                        {task.status && (
                          <Typography variant="caption" color="text.secondary">
                            Status: {task.status}
                          </Typography>
                        )}
                      </Stack>
                    }
                  />
                </ListItem>
                {index < tasks.length - 1 && <Divider component="li" />}
              </Fragment>
            ))}
          </List>
        )}
      </Stack>
    </Box>
  );
}

export default TaskList;
