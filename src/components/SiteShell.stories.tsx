import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { SiteFooter, SiteHeader } from './SiteShell';

const meta = {
  title: 'Components/Site chrome',
  parameters: { layout: 'fullscreen' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Header: Story = {
  render: () => <SiteHeader />,
  play: async ({ canvas, userEvent }) => {
    const navigation = canvas.getByRole('navigation', { name: 'メイン' });
    await expect(navigation).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: 'Projects' }),
    ).toHaveAttribute('href', '/projects');
    for (const [name, href] of Object.entries({
      GitHub: 'https://github.com/asari194617',
      X: 'https://x.com/asari194617',
      Qiita: 'https://qiita.com/asari194617',
      'Speaker Deck': 'https://speakerdeck.com/asari194617',
    })) {
      const link = canvas.getByRole('link', { name });
      await expect(link).toHaveAttribute('href', href);
      await expect(link.querySelector('svg')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
    }
    await userEvent.tab();
    await expect(
      canvas.getByRole('link', { name: 'asari ホーム' }),
    ).toHaveFocus();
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
