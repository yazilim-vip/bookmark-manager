// Managed by the skill dev-docs-site. Do not edit.
// Replaces the Mermaid component of @docusaurus/theme-mermaid.
// The stock component starts one render per diagram and starts it again when the color mode is
// known. Mermaid is one mutable singleton, so renders that overlap can return an empty SVG: on a
// direct page load, some diagrams stayed empty. This component runs the renders one after another,
// gives each render its own id, and drops the result of a render that is out of date.
//
// Mermaid calls transition() when the pointer is on a node. The package d3 declares no side effects,
// so webpack drops the import of d3-transition that adds this method. Without this line, a click or
// a hover on a node throws "tooltipElem.transition is not a function".
import 'd3-transition';
import React, {useEffect, useRef, useState} from 'react';
import ErrorBoundary from '@docusaurus/ErrorBoundary';
import {ErrorBoundaryErrorMessageFallback} from '@docusaurus/theme-common';
import {MermaidContainerClassName, useMermaidConfig} from '@docusaurus/theme-mermaid/client';
import {loadMermaid} from '@docusaurus/theme-mermaid/lib/client/loadMermaid';

let queue = Promise.resolve();
let counter = 0;

function renderInTurn(text, config) {
  const run = queue.then(async () => {
    const mermaid = await loadMermaid();
    const id = `mermaid-svg-${(counter += 1)}`;
    mermaid.initialize(config);
    try {
      return await mermaid.render(id, text);
    } catch (error) {
      // Mermaid leaves an error element in the page.
      document.querySelector(`#d${id}`)?.remove();
      throw error;
    }
  });
  queue = run.catch(() => {});
  return run;
}

function MermaidRenderer({value}) {
  const config = useMermaidConfig();
  const [result, setResult] = useState(null);
  const ref = useRef(null);
  useEffect(() => {
    let current = true;
    renderInTurn(value, config).then(
      (rendered) => current && setResult(rendered),
      (error) =>
        current &&
        setResult(() => {
          throw error;
        }),
    );
    return () => {
      current = false;
    };
  }, [value, config]);
  useEffect(() => {
    result?.bindFunctions?.(ref.current);
    // The natural width of the diagram, for the rule that keeps a diagram readable on a phone.
    const svg = ref.current?.querySelector('svg');
    const width = Number((svg?.getAttribute('viewBox') ?? '').split(/\s+/)[2]);
    if (svg && width > 0) {
      svg.style.setProperty('--site-natural', `${Math.round(width)}px`);
    }
  }, [result]);
  if (result === null) {
    return null;
  }
  return (
    <div
      ref={ref}
      className={MermaidContainerClassName}
      // eslint-disable-next-line react/no-danger
      dangerouslySetInnerHTML={{__html: result.svg}}
    />
  );
}

export default function Mermaid(props) {
  return (
    <ErrorBoundary fallback={(params) => <ErrorBoundaryErrorMessageFallback {...params} />}>
      <MermaidRenderer {...props} />
    </ErrorBoundary>
  );
}
