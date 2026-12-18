import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-card-header'];

const meta = {
  title: 'Components/CardHeader',
  args: { headingLevel: 3, heading: 'Monthly report', description: 'Updated an hour ago' },
  argTypes: {
    description: { control: 'text' },
    heading: { control: 'text' },
    headingLevel: { control: 'select', options: [2, 3, 4, 5, 6] },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-card-header"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
