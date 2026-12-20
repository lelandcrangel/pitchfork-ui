import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-multi-select'];

const meta = {
  title: 'Components/MultiSelect',
  args: {
    descriptionPlacement: 'below',
    disabled: false,
    open: false,
    placeholder: 'Select options',
    required: false,
    value: 'red,blue',
    label: 'Colours',
    name: 'colours',
  },
  argTypes: {
    description: { control: 'text' },
    descriptionPlacement: { control: 'select', options: ['above', 'below'] },
    disabled: { control: 'boolean' },
    error: { control: 'text' },
    label: { control: 'text' },
    maxVisibleOptions: { control: 'number' },
    name: { control: 'text' },
    open: { control: 'boolean' },
    placeholder: { control: 'text' },
    required: { control: 'boolean' },
    value: { control: 'text' },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-multi-select"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
