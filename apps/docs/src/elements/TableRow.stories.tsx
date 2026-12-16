import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-table-row'];

const meta = {
  title: 'Components/TableRow',
  args: { head: true, last: false, odd: false },
  argTypes: {
    head: { control: 'boolean' },
    last: { control: 'boolean' },
    odd: { control: 'boolean' },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-table-row"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
