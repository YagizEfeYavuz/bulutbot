import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, renderHook } from '@testing-library/react';
import { ErrorBoundary } from '../../../src/components/ErrorBoundary';
import { useBulutStore } from '../../../src/store/useBulutStore';
import { mockStorage } from '../harness/mockStorage';

const StoreConsumer: React.FC = () => {
  const { bots, activeConversationId } = useBulutStore();
  return (
    <div>
      <span data-testid="bot-count">{bots.length}</span>
      <span data-testid="active-conv">{activeConversationId}</span>
    </div>
  );
};

describe('Tier 3 Interaction TC-X01: F01 (Safe Store) + F02 (ErrorBoundary)', () => {
  it('TC-X01: Corrupted storage is safely intercepted by store without triggering ErrorBoundary', () => {
    // Deliberately corrupt multiple localStorage keys
    mockStorage.setItem('bulutbot_bots', '{ [corrupted_json');
    mockStorage.setItem('bulutbot_messages', 'undefined');
    mockStorage.setItem('bulutbot_conversations', 'null');

    render(
      <ErrorBoundary>
        <StoreConsumer />
      </ErrorBoundary>
    );

    // ErrorBoundary should NOT need to catch because Safe Store handled parse safely
    expect(screen.queryByText(/Beklenmeyen Bir Hata Oluştu/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('bot-count')).toBeInTheDocument();
    expect(screen.getByTestId('active-conv')).toBeInTheDocument();
  });
});
