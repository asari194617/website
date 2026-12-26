import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { themeKey } from '../model/theme';
import { SiteFooter, SiteHeader } from './SiteShell';

const meta = {
  title: 'Components/Site chrome',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Header: Story = {
  render: () => <SiteHeader />,
  beforeEach: () => {
    const previous = localStorage.getItem(themeKey);
    localStorage.setItem(themeKey, 'light');
    return () => {
      if (previous === null) localStorage.removeItem(themeKey);
      else localStorage.setItem(themeKey, previous);
    };
  },
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.getByRole('navigation', { name: 'メイン' }),
    ).toBeVisible();
    await userEvent.click(
      canvas.getByRole('button', { name: 'ダークテーマに切り替え' }),
    );
    await expect(
      canvas.getByRole('button', { name: 'ライトテーマに切り替え' }),
    ).toBeVisible();
  },
};

export const Footer: Story = {
  render: () => <SiteFooter />,
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('link', { name: 'GitHub' })).toHaveAttribute(
      'href',
      'https://github.com/asari194617',
    );
  },
};
