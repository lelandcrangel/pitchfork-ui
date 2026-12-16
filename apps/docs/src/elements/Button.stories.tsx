import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-button'];

const meta = {
  title: 'Components/Button',
  args: {
    children: 'Button',
    disabled: false,
    fullWidth: false,
    loading: false,
    size: 'md',
    type: 'button',
    variant: 'primary',
  },
  argTypes: {
    children: { control: 'text' },
    disabled: { control: 'boolean' },
    download: { control: 'text' },
    fullWidth: { control: 'boolean' },
    href: { control: 'text' },
    label: { control: 'text' },
    loading: { control: 'boolean' },
    rel: { control: 'text' },
    size: { control: 'select', options: ['lg', 'md', 'sm'] },
    target: { control: 'text' },
    type: { control: 'select', options: ['button', 'reset', 'submit'] },
    variant: { control: 'select', options: ['destructive', 'ghost', 'primary', 'secondary'] },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-button"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
