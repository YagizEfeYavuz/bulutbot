import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CharacterCreator } from '../../../src/components/CharacterCreator';
import { BotModal } from '../../../src/components/BotModal';
import { Bot } from '../../../src/types';

describe('Feature 12 (Tier 1): Bot Management & Configuration Flows', () => {
  it('TC-F12-01: CharacterCreator modal mounts with name input and avatar controls', () => {
    const onSave = vi.fn();
    render(<CharacterCreator onSave={onSave} />);

    expect(screen.getByDisplayValue('Yeni Bot')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Akıllı Asistan')).toBeInTheDocument();
  });

  it('TC-F12-02: Editing bot name and role updates state values in form', () => {
    const onSave = vi.fn();
    render(<CharacterCreator onSave={onSave} />);

    const nameInput = screen.getByDisplayValue('Yeni Bot');
    fireEvent.change(nameInput, { target: { value: 'Kod Uzmanı' } });

    expect(screen.getByDisplayValue('Kod Uzmanı')).toBeInTheDocument();
  });

  it('TC-F12-03: Submitting valid CharacterCreator form calls onSave with data', () => {
    const onSave = vi.fn();
    render(
      <CharacterCreator
        initialName="Özel Asistan"
        initialRole="Analist"
        initialShape="squircle"
        initialColor="blue"
        initialExpression="happy"
        onSave={onSave}
      />
    );

    const saveButtons = screen.getAllByRole('button');
    const submitBtn = saveButtons.find(b => b.textContent?.includes('Kaydet') || b.textContent?.includes('Karakteri Tamamla')) || saveButtons[saveButtons.length - 1];

    fireEvent.click(submitBtn);

    expect(onSave).toHaveBeenCalled();
    const savedData = onSave.mock.calls[0][0];
    expect(savedData.name).toBe('Özel Asistan');
    expect(savedData.role).toBe('Analist');
  });

  it('TC-F12-04: BotModal opens with existing bot data populated for editing', () => {
    const existingBot: Bot = {
      id: 'bot-edit-1',
      name: 'Mevcut Bot',
      role: 'Sunumcu',
      systemPrompt: 'Sunum hazırla.',
      avatarShape: 'diamond',
      avatarColor: 'purple',
      avatarExpression: 'proud',
      modelId: 'gemini-3.8-flash'
    };

    render(
      <BotModal
        isOpen={true}
        botToEdit={existingBot}
        onClose={vi.fn()}
        onSave={vi.fn()}
      />
    );

    expect(screen.getByDisplayValue('Mevcut Bot')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Sunumcu')).toBeInTheDocument();

    const settingsTab = screen.getByTitle('Model, PC Erişimi & Prompt');
    fireEvent.click(settingsTab);

    expect(screen.getByDisplayValue('Sunum hazırla.')).toBeInTheDocument();
  });

  it('TC-F12-05: BotModal onSave callback receives updated bot details', () => {
    const onSave = vi.fn();
    const existingBot: Bot = {
      id: 'bot-edit-2',
      name: 'Eski Ad',
      role: 'Danışman',
      systemPrompt: 'Yol göster.',
      avatarShape: 'circle',
      avatarColor: 'blue',
      modelId: 'gemini-3.8-flash'
    };

    render(
      <BotModal
        isOpen={true}
        botToEdit={existingBot}
        onClose={vi.fn()}
        onSave={onSave}
      />
    );

    const nameInput = screen.getByDisplayValue('Eski Ad');
    fireEvent.change(nameInput, { target: { value: 'Yeni Ad' } });

    const saveBtn = screen.getByRole('button', { name: /Kaydet|Güncelle/i });
    fireEvent.click(saveBtn);

    expect(onSave).toHaveBeenCalled();
    const [payload, id] = onSave.mock.calls[0];
    expect(payload.name).toBe('Yeni Ad');
    expect(id).toBe('bot-edit-2');
  });
});
