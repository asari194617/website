import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect } from 'storybook/test';
import { ExternalLink, PageIntro, SectionHeading } from './Sections';

const meta = { title: 'Components/Sections' } satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Introduction: Story = {
  render: () => (
    <main>
      <PageIntro
        title="Taskly"
        description="クラスの課題と日直をまとめて管理。"
        back={{ to: '/projects', label: 'Projects' }}
      >
        <ExternalLink href="https://github.com/asari194617/taskly">
          Taskly の GitHub
        </ExternalLink>
      </PageIntro>
      <section aria-labelledby="storybook-section">
        <SectionHeading id="storybook-section" title="設計と運用" />
      </section>
    </main>
  ),
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole('heading', { level: 1, name: 'Taskly' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('link', { name: 'Projects' }),
    ).toHaveAttribute('href', '/projects');
  },
};
