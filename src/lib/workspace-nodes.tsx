import { Node, mergeAttributes } from '@tiptap/core';
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from '@tiptap/react';
import { Link } from '@tanstack/react-router';
import { FileText } from 'lucide-react';
export const Callout = Node.create({ name:'callout', group:'block', content:'block+', defining:true,
  addAttributes: () => ({ icon:{default:'💡'}, tone:{default:'neutral'} }),
  parseHTML: () => [{tag:'aside[data-callout]'}],
  renderHTML: ({HTMLAttributes}) => ['aside',mergeAttributes(HTMLAttributes,{'data-callout':'','class':'scrap-callout'}),0],
});
function PageLinkView({node}: NodeViewProps) { const id = String(node.attrs['pageId'] ?? ''); return <NodeViewWrapper className="my-3" contentEditable={false}><Link to="/page/$id" params={{id}} className="flex items-center gap-3 rounded-lg border border-border px-4 py-3 text-foreground transition-colors hover:bg-accent"><FileText className="h-4 w-4 shrink-0 text-muted-foreground"/><span className="truncate">{String(node.attrs['title'] || 'Untitled page')}</span></Link></NodeViewWrapper>; }
export const PageLink = Node.create({name:'pageLink',group:'block',atom:true,draggable:true,
 addAttributes: () => ({pageId:{default:''},title:{default:''}}),
 parseHTML: () => [{tag:'div[data-page-link]',getAttrs: el => ({pageId:el.getAttribute('data-page-link'),title:el.textContent})}],
 renderHTML: ({node}) => ['div',{'data-page-link':node.attrs['pageId']},['a',{href:`/page/${node.attrs['pageId']}`},String(node.attrs['title'] || 'Untitled page')]],
 addNodeView: () => ReactNodeViewRenderer(PageLinkView),
});
