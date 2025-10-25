import { ChangeEvent, FormEvent, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Grid,
  Stack,
  TextField,
  Typography
} from '@mui/material';
import { endpoints } from '../config';
import type { CreateTaskPayload, Task } from '../types';

interface TaskFormProps {
  onTaskCreated?: (task: Task) => void;
}

interface SubmissionState {
  status: 'idle' | 'loading' | 'success' | 'error';
  message?: string;
}

const initialPayload: CreateTaskPayload = {
  title: '',
  description: '',
  dueDate: ''
};

function TaskForm({ onTaskCreated }: TaskFormProps) {
  const [payload, setPayload] = useState<CreateTaskPayload>(initialPayload);
  const [submissionState, setSubmissionState] = useState<SubmissionState>({ status: 'idle' });

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!payload.title.trim()) {
      setSubmissionState({ status: 'error', message: 'Title is required.' });
      return;
    }

    setSubmissionState({ status: 'loading' });

    try {
      const response = await fetch(endpoints.tasks, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title: payload.title.trim(),
          description: payload.description?.trim() || undefined,
          dueDate: payload.dueDate ? new Date(payload.dueDate).toISOString() : undefined
        })
      });

      if (!response.ok) {
        throw new Error(`Failed to create task. (${response.status})`);
      }

      const createdTask: Task = await response.json();
      setSubmissionState({ status: 'success', message: 'Task created successfully.' });
      setPayload(initialPayload);
      onTaskCreated?.(createdTask);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unexpected error creating task.';
      setSubmissionState({ status: 'error', message });
    }
  };

  const handleChange = (field: keyof CreateTaskPayload) => (event: ChangeEvent<HTMLInputElement>) => {
    setPayload((prev) => ({
      ...prev,
      [field]: event.target.value
    }));
  };

  return (
    <Box component="section" aria-label="Create new task" sx={{ width: '100%' }}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h5">
          Create a Task
        </Typography>
        {submissionState.status === 'success' && submissionState.message && (
          <Alert severity="success">{submissionState.message}</Alert>
        )}
        {submissionState.status === 'error' && submissionState.message && (
          <Alert severity="error">{submissionState.message}</Alert>
        )}
        <Box component="form" noValidate onSubmit={handleSubmit}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}>
              <TextField
                required
                fullWidth
                label="Title"
                name="title"
                value={payload.title}
                onChange={handleChange('title')}
                placeholder="e.g. Review pull requests"
              />
            </Grid>
            <Grid item xs={12} md={6}>
              <TextField
                fullWidth
                label="Due Date"
                type="date"
                name="dueDate"
                value={payload.dueDate ?? ''}
                onChange={handleChange('dueDate')}
                InputLabelProps={{ shrink: true }}
              />
            </Grid>
            <Grid item xs={12}>
              <TextField
                fullWidth
                label="Description"
                name="description"
                value={payload.description ?? ''}
                onChange={handleChange('description')}
                placeholder="Add details to help complete the task"
                multiline
                minRows={3}
              />
            </Grid>
            <Grid item xs={12} display="flex" justifyContent={{ xs: 'stretch', sm: 'flex-end' }}>
              <Button
                type="submit"
                variant="contained"
                color="primary"
                disabled={submissionState.status === 'loading'}
              >
                {submissionState.status === 'loading' ? 'Submitting…' : 'Add Task'}
              </Button>
            </Grid>
          </Grid>
        </Box>
      </Stack>
    </Box>
  );
}

export default TaskForm;
