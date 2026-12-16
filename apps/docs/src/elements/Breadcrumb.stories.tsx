import type { Meta, StoryObj } from '@storybook/react-vite';
import { ElementPlayground } from '../ElementPlayground';
import { elementExamples } from '../element-examples';

// Generated from packages/elements/dist/docs.json by
// scripts/build-elements-docs.mjs. The markup comes from
// apps/docs/src/element-examples.ts; edit it there.

const example = elementExamples['pf-breadcrumb'];

const meta = {
  title: 'Components/Breadcrumb',
  args: {
    children: 'Home',
    current: false,
    currentPage: false,
    last: false,
    separator: '/',
    href: '#',
  },
  argTypes: {
    children: { control: 'text' },
    current: { control: 'boolean' },
    currentPage: { control: 'boolean' },
    href: { control: 'text' },
    last: { control: 'boolean' },
    separator: { control: 'text' },
  },
  render: (args) => (
    <ElementPlayground
      tag="pf-breadcrumb"
      html={example.interactive ?? example.html}
      args={args}
      setup={example.setup}
      fill={example.fill}
    />
  ),
} satisfies Meta;

export default meta;

export const Interactive: StoryObj<typeof meta> = {};
