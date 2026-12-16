import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-modal-header'];

const meta = {
  title: 'Components/ModalHeader',
  args: { heading: 'Rename the project', description: 'Links to the old name stop working.' },
  argTypes: { description: { control: 'text' }, heading: { control: 'text' } },
  render: (args) => (
    <ElementPlayground
      tag="pf-modal-header"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
