import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as SplashScreen from 'expo-splash-screen';
import React from 'react';

import { ErrorBoundary } from '@/app/_layout';

jest.mock('expo-splash-screen', () => ({ preventAutoHideAsync: jest.fn(() => Promise.resolve()), hideAsync: jest.fn(() => Promise.resolve()) }));

it('offers another try instead of closing when a screen fails, and never leaves the splash up', async () => {
  const retry = jest.fn(async () => {});
  await render(<ErrorBoundary error={new Error('boom')} retry={retry} />);
  expect(SplashScreen.hideAsync).toHaveBeenCalled();
  expect(screen.queryByText(/boom/)).toBeNull();
  await act(async () => { fireEvent.press(screen.getByTestId('oops-retry')); });
  expect(retry).toHaveBeenCalled();
});
