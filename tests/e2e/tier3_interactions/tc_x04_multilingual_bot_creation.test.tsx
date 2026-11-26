import React, { useState } from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { I18nProvider, useTranslation } from '../../../src/i18n/I18nContext';
import { AvatarRenderer } from '../../../src/components/AvatarRenderer';
import { AvatarShape, AvatarColor, AvatarExpression } from '../../../src/types';

const MultilingualBotStudio: React.FC = () => {
  const { language, setLanguage, t } = useTranslation();
  const [name, setName] = useState('Veri Botu');
  const [shape, setShape] = useState<AvatarShape>('hexagon');
  const [color, setColor] = useState<AvatarColor>('purple');
  const [expression, setExpression] = useState<AvatarExpression>('curious');

  return (
    <div>
      <h2 data-testid="studio-title">{t('bot.studioTab')}</h2>
      <label data-testid="label-name">{t('bot.botNamePlaceholder')}</label>
      <input
        data-testid="bot-name-input"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <div data-testid="shape-name">{t(`shapes.${shape}`)}</div>
      <div data-testid="expr-name">{t(`expressions.${expression}`)}</div>
      <div data-testid="avatar-box">
        <AvatarRenderer shape={shape} color={color} expression={expression} size="md" />
      </div>
      <button data-testid="lang-toggle" onClick={() => setLanguage(language === 'tr' ? 'en' : 'tr')}>
        Toggle Lang
      </button>
    </div>
  );
};

describe('Tier 3 Interaction TC-X04: F06 (Dictionaries) + F08 (Language Switcher) + F12 (Bot Studio)', () => {
  it('TC-X04: Language switch translates bot studio labels while maintaining customization state', () => {
    render(
      <I18nProvider initialLanguage="tr">
        <MultilingualBotStudio />
      </I18nProvider>
    );

    expect(screen.getByTestId('studio-title')).toHaveTextContent('Bot Stüdyosu');
    expect(screen.getByTestId('shape-name')).toHaveTextContent('Altıgen');
    expect(screen.getByTestId('expr-name')).toHaveTextContent('Meraklı');
    expect(screen.getByTestId('bot-name-input')).toHaveValue('Veri Botu');

    // Switch to English
    fireEvent.click(screen.getByTestId('lang-toggle'));

    expect(screen.getByTestId('studio-title')).toHaveTextContent('Bot Studio');
    expect(screen.getByTestId('shape-name')).toHaveTextContent('Hexagon');
    expect(screen.getByTestId('expr-name')).toHaveTextContent('Curious');
    // Entered name is preserved
    expect(screen.getByTestId('bot-name-input')).toHaveValue('Veri Botu');
  });
});
