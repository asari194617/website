import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { projects } from '../content/projects';
import { ProjectCard } from './ProjectCard';

const meta = {
  component: ProjectCard,
  title: 'Components/ProjectCard',
  args: { project: projects[0], heading: 'h2' },
  decorators: [
    (Story) => (
      <main aria-label="カードのプレビュー">
        <Story />
      </main>
    ),
  ],
} satisfies Meta<typeof ProjectCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Featured: Story = {
  play: async ({ canvas, userEvent }) => {
    const link = canvas.getByRole('link', { name: 'Taskly' });
    await expect(link).toHaveAttribute('href', '/projects/taskly');
    await expect(canvas.getByText('2分26秒')).toBeVisible();
    await userEvent.tab();
    await expect(link).toHaveFocus();
  },
};

export const Audacity: Story = { args: { project: projects[1] } };
export const Eventapo: Story = { args: { project: projects[2] } };
export const Standard: Story = {
  args: { project: projects[3] },
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { name: '企業ガイダンス支援' }),
    ).toBeVisible();
  },
};
