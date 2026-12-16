import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-description-list'];

const meta = {
  title: 'Components/DescriptionList',
  args: { divided: true, orientation: 'horizontal' },
  argTypes: {
    divided: { control: 'boolean' },
    orientation: { control: 'select', options: ['horizontal', 'vertical'] },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-description-list"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
