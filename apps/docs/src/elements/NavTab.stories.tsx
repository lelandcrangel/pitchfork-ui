import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-nav-tab'];

const meta = {
  title: 'Components/NavTab',
  args: {
    children: 'Classes',
    badgePlacement: 'end',
    current: false,
    currentPage: true,
    disabled: false,
    fullWidth: false,
    iconPlacement: 'start',
    size: 'md',
    variant: 'underline',
    href: '#classes',
  },
  argTypes: {
    children: { control: 'text' },
    badgePlacement: { control: 'select', options: ['end', 'start'] },
    count: { control: 'number' },
    current: { control: 'boolean' },
    currentPage: { control: 'boolean' },
    disabled: { control: 'boolean' },
    fullWidth: { control: 'boolean' },
    href: { control: 'text' },
    icon: { control: 'text' },
    iconPlacement: { control: 'select', options: ['end', 'start'] },
    rel: { control: 'text' },
    size: { control: 'select', options: ['md', 'sm'] },
    target: { control: 'text' },
    variant: { control: 'select', options: ['pills', 'underline'] },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-nav-tab"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
