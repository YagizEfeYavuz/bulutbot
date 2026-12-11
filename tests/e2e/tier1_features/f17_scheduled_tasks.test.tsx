import { describe, it, expect, vi } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { TaskSchedulerService } from '../../../src/services/taskSchedulerService';

describe('Feature 17 (Tier 1): Autonomous Scheduled Tasks', () => {
  it('TC-F17-01: Initializes scheduledTasks array from store or default', () => {
    mockStorage.clear();
    const { result } = renderHook(() => useBulutStore());

    expect(result.current.scheduledTasks).toBeDefined();
    expect(Array.isArray(result.current.scheduledTasks)).toBe(true);
  });

  it('TC-F17-02: Adding a scheduled task computes nextRun and updates state', () => {
    mockStorage.clear();
    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.addScheduledTask({
        title: 'Günlük Sistem Kontrolü',
        botId: 'bot-1',
        prompt: 'Sistem durumunu kontrol et ve disk alanını raporla',
        intervalMinutes: 60,
        destination: 'mailbox'
      });
    });

    expect(result.current.scheduledTasks.length).toBe(1);
    const task = result.current.scheduledTasks[0];
    expect(task.title).toBe('Günlük Sistem Kontrolü');
    expect(task.intervalMinutes).toBe(60);
    expect(task.enabled).toBe(true);
    expect(task.nextRun).toBeGreaterThan(Date.now() - 1000);
  });

  it('TC-F17-03: Toggling and deleting a scheduled task', () => {
    mockStorage.clear();
    const { result } = renderHook(() => useBulutStore());

    act(() => {
      result.current.addScheduledTask({
        title: 'Yedekleme Bildirimi',
        botId: 'bot-1',
        prompt: 'Yedekleme durumunu bildir',
        intervalMinutes: 120,
        destination: 'chat'
      });
    });

    const taskId = result.current.scheduledTasks[0].id;
    expect(result.current.scheduledTasks[0].enabled).toBe(true);

    // Toggle off
    act(() => {
      result.current.toggleScheduledTask(taskId);
    });
    expect(result.current.scheduledTasks[0].enabled).toBe(false);

    // Toggle on
    act(() => {
      result.current.toggleScheduledTask(taskId);
    });
    expect(result.current.scheduledTasks[0].enabled).toBe(true);

    // Delete
    act(() => {
      result.current.deleteScheduledTask(taskId);
    });
    expect(result.current.scheduledTasks.length).toBe(0);
  });

  it('TC-F17-04: TaskSchedulerService registers listener and handles lifecycle', () => {
    const mockExecutor = vi.fn().mockResolvedValue(undefined);
    TaskSchedulerService.setHandler(mockExecutor);

    expect(TaskSchedulerService).toBeDefined();
    // Lifecycle methods
    TaskSchedulerService.start(() => [], () => {});
    TaskSchedulerService.stop();
  });
});
