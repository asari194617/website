import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { projects } from '../content/projects';
import { ProjectList } from './ProjectList';

const meta = {
  component: ProjectList,
  title: 'Components/ProjectList',
  args: {
    projects: projects.filter((project) => project.featured),
    heading: 'h2',
  },
  decorators: [
    (Story) => (
      <main aria-label="開発実績のプレビュー">
        <Story />
      </main>
    ),
  ],
} satisfies Meta<typeof ProjectList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Featured: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: '課題・日直管理サービス' });
    await expect(link).toHaveAttribute('href', '/projects/taskly');
    await expect(canvas.getAllByRole('listitem')).toHaveLength(3);
    await expect(canvas.queryByText('2分26秒')).not.toBeInTheDocument();
    await userEvent.tab();
    await expect(link).toHaveFocus();
  },
};

export const Complete: Story = { args: { projects } };
