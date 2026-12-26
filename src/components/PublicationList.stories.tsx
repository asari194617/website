import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { publications } from '../content/writing';
import { PublicationList } from './PublicationList';

const meta = {
  title: 'Components/PublicationList',
  component: PublicationList,
  args: { items: publications },
  decorators: [
    (Story) => (
      <main aria-label="記事一覧のプレビュー">
        <Story />
      </main>
    ),
  ],
} satisfies Meta<typeof PublicationList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const ArticlesAndTalks: Story = {
  play: async ({ canvas }) => {
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await expect(
      canvas.getByRole('link', {
        name: /宿題と日直を管理するWebサービスを作った/,
      }),
    ).toHaveAttribute('href', publications[2].url);
  },
};
