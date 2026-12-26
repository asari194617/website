import { MemoryRouter } from 'react-router-dom';
import type { Preview } from '@storybook/react-vite';
import '../src/fonts.css';
import '../src/styles.css';

const preview: Preview = {
  decorators: [
    (Story) => (
      <MemoryRouter>
        <Story />
      </MemoryRouter>
    ),
  ],
  parameters: {
    a11y: { test: 'error' },
    layout: 'padded',
  },
};

export default preview;
