import React from 'react';
import { describe, it, expect } from 'vitest';
import { screen, fireEvent, act, cleanup } from '@testing-library/react';
import { mountBulutBotApp } from '../harness/renderHarness';

describe('Tier 4 Real-World Scenario 1: Turkish User Cold-Boot & Custom Assistant Journey', () => {
  it('TC-RW-01: Cold boot under Turkish locale executes onboarding gate check and activates assistant workspace', async () => {
    // 1. Pristine storage, Turkish OS locale: Onboarding gate is active
    await mountBulutBotApp({
      onboarded: false,
      locale: 'tr-TR'
    });

    // Verify OnboardingModal gate is blocking access to chat area
    expect(screen.getByPlaceholderText('Bot İsmi')).toBeInTheDocument();
    expect(screen.getByText('Model, PC Erişimi & Prompt')).toBeInTheDocument();
    expect(screen.getAllByText('İzinli').length).toBeGreaterThanOrEqual(1);

    // 2. Cold boot with onboarding completed: Workspace renders in Turkish
    cleanup();
    await mountBulutBotApp({
      onboarded: true,
      locale: 'tr-TR'
    });

    // Workspace elements active in Turkish
    expect(screen.getAllByText('Bulut Bot').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/Akıllı Asistan/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Posta Kutusu')).toBeInTheDocument();
    expect(screen.getByText(/Botlar/i)).toBeInTheDocument();
  });
});
