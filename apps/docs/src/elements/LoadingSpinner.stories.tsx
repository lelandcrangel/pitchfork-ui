import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-loading-spinner'];

const meta = {
  title: 'Components/LoadingSpinner',
  args: { label: 'Loading', size: 24 },
  argTypes: { label: { control: 'text' }, size: { control: 'number' } },
  render: (args) => (
    <ElementPlayground
      tag="pf-loading-spinner"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
