import React from 'react';
import { SymbolView } from 'expo-symbols';

interface AppSymbolProps {
  name: string;
  size?: number;
  color?: string;
  style?: any;
}

export function AppSymbol({ name, size = 20, color, style }: AppSymbolProps) {
  // Map common symbols between iOS (SF Symbols) and Android (Material Symbols)
  const mapping: Record<string, { ios: string; android: string }> = {
    home: { ios: 'house.fill', android: 'home' },
    marks: { ios: 'square.and.pencil', android: 'edit' },
    requests: { ios: 'doc.text.fill', android: 'assignment' },
    profile: { ios: 'person.fill', android: 'person' },
    attendance: { ios: 'checkmark.circle.fill', android: 'check_circle' },
    observations: { ios: 'eye.fill', android: 'visibility' },
    notifications: { ios: 'bell.fill', android: 'notifications' },
    grade_assessments: { ios: 'chart.bar.fill', android: 'bar_chart' },
    approved: { ios: 'checkmark.circle.fill', android: 'check_circle' },
    rejected: { ios: 'xmark.circle.fill', android: 'cancel' },
    warning: { ios: 'exclamationmark.triangle.fill', android: 'warning' },
    book: { ios: 'book.fill', android: 'book' },
    calendar: { ios: 'calendar', android: 'calendar_today' },
    back: { ios: 'chevron.left', android: 'arrow_back' },
    plus: { ios: 'plus', android: 'add' },
    info: { ios: 'info.circle.fill', android: 'info' },
    eye: { ios: 'eye.fill', android: 'visibility' },
    eye_slash: { ios: 'eye.slash.fill', android: 'visibility_off' }
  };

  const symbol = mapping[name] || { ios: 'questionmark.circle', android: 'help' };
  
  return (
    <SymbolView
      name={symbol}
      size={size}
      tintColor={color}
      style={style}
    />
  );
}
