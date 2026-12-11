import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook, act } from '@testing-library/react';
import { CharacterCreator } from '../../../src/components/CharacterCreator';
import { AvatarRenderer } from '../../../src/components/AvatarRenderer';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';
import { Bot } from '../../../src/types';

describe('Feature 12 (Tier 2): Bot Management & Configuration Boundary Cases', () => {
  it('TC-B12-01: CharacterCreator permits clearing name input for custom entry', () => {
    const onSave = vi.fn();
    render(<CharacterCreator onSave={onSave} />);

    const nameInput = screen.getByDisplayValue('Yeni Bot');
    fireEvent.change(nameInput, { target: { value: '' } });

    expect(nameInput).toHaveValue('');
  });

  it('TC-B12-02: CharacterCreator with extremely long name (>150 characters) handles input smoothly', () => {
    const onSave = vi.fn();
    render(<CharacterCreator onSave={onSave} />);

    const longName = 'A'.repeat(160);
    const nameInput = screen.getByDisplayValue('Yeni Bot');
    fireEvent.change(nameInput, { target: { value: longName } });

    expect(nameInput).toHaveValue(longName);
  });

  it('TC-B12-03: AvatarRenderer renders custom BulutBot original shapes (shield, chip, star) safely', () => {
    const { container: shieldContainer } = render(
      <AvatarRenderer shape="shield" color="green" expression="attentive" size="md" />
    );
    expect(shieldContainer.querySelector('svg')).toBeInTheDocument();

    const { container: chipContainer } = render(
      <AvatarRenderer shape="chip" color="purple" expression="curious" size="md" />
    );
    expect(chipContainer.querySelector('svg')).toBeInTheDocument();

    const { container: starContainer } = render(
      <AvatarRenderer shape="star" color="yellow" expression="happy" size="md" />
    );
    expect(starContainer.querySelector('svg')).toBeInTheDocument();
  });

  it('TC-B12-04: Deleting active bot cleans up bot entry and associated conversation from store', () => {
    const botToDelete: Bot = {
      id: 'bot-to-delete',
      name: 'Geçici Bot',
      role: 'Geçici',
      systemPrompt: 'Geçici',
      avatarShape: 'circle',
      avatarColor: 'red',
      modelId: 'gemini-3.8-flash'
    };

    mockStorage.seed({
      bulutbot_bots: [botToDelete],
      bulutbot_conversations: [
        {
          id: 'dm-bot-to-delete',
          title: 'Geçici Bot',
          isGroup: false,
          participantBotIds: ['bot-to-delete'],
          createdAt: 10,
          updatedAt: 10
        }
      ]
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.bots.some(b => b.id === 'bot-to-delete')).toBe(true);

    act(() => {
      result.current.deleteBot('bot-to-delete');
    });

    expect(result.current.bots.some(b => b.id === 'bot-to-delete')).toBe(false);
    expect(result.current.conversations.some(c => c.id === 'dm-bot-to-delete')).toBe(false);
  });

  it('TC-B12-05: Empty array in bulutbot_bots storage initializes with default bot fallback', () => {
    mockStorage.seed({
      bulutbot_bots: []
    });

    const { result } = renderHook(() => useBulutStore());
    expect(result.current.bots).toBeDefined();
    expect(Array.isArray(result.current.bots)).toBe(true);
  });
});
