import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-input'];

const meta = {
  title: 'Components/Input',
  args: {
    clearable: false,
    descriptionPlacement: 'below',
    disabled: false,
    readonly: false,
    required: false,
    revealable: false,
    type: 'text',
    value: '',
    label: 'Email',
    name: 'email',
    placeholder: 'you@example.com',
  },
  argTypes: {
    clearable: { control: 'boolean' },
    description: { control: 'text' },
    descriptionPlacement: { control: 'select', options: ['above', 'below'] },
    disabled: { control: 'boolean' },
    error: { control: 'text' },
    label: { control: 'text' },
    name: { control: 'text' },
    placeholder: { control: 'text' },
    readonly: { control: 'boolean' },
    required: { control: 'boolean' },
    revealable: { control: 'boolean' },
    type: { control: 'select', options: ['email', 'password', 'search', 'tel', 'text', 'url'] },
    value: { control: 'text' },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-input"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
