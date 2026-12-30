import { signed } from './labels';
import { biasOf, contribution, EDGES, NODES, OUTPUT_NODE, type Sample } from './networkModel';

export type Selection =
  | { readonly kind: 'node'; readonly node: number }
  | { readonly kind: 'edge'; readonly edge: number };

export function NetworkDetails({
  sample,
  selection,
}: {
  sample: Sample | null;
  selection: Selection | null;
}) {
  if (!sample) return <p className="hint">Waiting for the first agents.</p>;
  if (selection?.kind === 'edge') return <EdgeDetails sample={sample} edge={selection.edge} />;
  const node = selection?.node ?? OUTPUT_NODE;
  return NODES[node].layer === 'input' ? (
    <InputDetails sample={sample} node={node} />
  ) : (
    <SumDetails sample={sample} node={node} />
  );
}

function EdgeDetails({ sample, edge }: { sample: Sample; edge: number }) {
  const { from, to, weight } = EDGES[edge];
  const value = sample.genome[weight];
  const target = to === OUTPUT_NODE ? 'jumping' : NODES[to].name.toLowerCase();
  return (
    <>
      <h3>
        {NODES[from].name} to {NODES[to].name.toLowerCase()}
      </h3>
      <p>
        {signed(sample.values[from])} × weight {signed(value)} ={' '}
        <b>{signed(contribution(sample, EDGES[edge]))}</b>
      </p>
      <p className="hint">
        {value < 0
          ? `A negative weight: the higher the value, the more it holds back ${target}.`
          : `A positive weight: the higher the value, the more it pushes ${target}.`}
      </p>
    </>
  );
}

function InputDetails({ sample, node }: { sample: Sample; node: number }) {
  const { name, meaning } = NODES[node];
  return (
    <>
      <h3>
        {name}: {signed(sample.values[node])}
      </h3>
      <p className="hint">{meaning}</p>
      <Contributions
        sample={sample}
        edges={EDGES.filter(({ from }) => from === node)}
        heading="Goes to"
        nodeOf={({ to }) => to}
      />
    </>
  );
}

function SumDetails({ sample, node }: { sample: Sample; node: number }) {
  const { name, meaning } = NODES[node];
  const value = sample.values[node];
  const bias = biasOf(sample.genome, node);
  const incoming = EDGES.filter(({ to }) => to === node);
  const sum = incoming.reduce((total, edge) => total + contribution(sample, edge), bias);
  const isOutput = node === OUTPUT_NODE;
  return (
    <>
      <h3>{isOutput ? `${name}: ${value > 0 ? 'jump' : 'fall'}` : `${name}: ${signed(value)}`}</h3>
      <p className="hint">{meaning}</p>
      <Contributions
        sample={sample}
        edges={incoming}
        heading="From"
        nodeOf={({ from }) => from}
        bias={bias}
        total={sum}
      />
    </>
  );
}

interface ContributionsProps {
  readonly sample: Sample;
  readonly edges: typeof EDGES;
  readonly heading: string;
  readonly nodeOf: (edge: (typeof EDGES)[number]) => number;
  readonly bias?: number;
  readonly total?: number;
}

function Contributions({ sample, edges, heading, nodeOf, bias, total }: ContributionsProps) {
  return (
    <table className="contributions">
      <thead>
        <tr>
          <th scope="col">{heading}</th>
          <th scope="col">Value</th>
          <th scope="col">Weight</th>
          <th scope="col">Adds</th>
        </tr>
      </thead>
      <tbody>
        {edges.map((edge) => (
          <tr key={edge.weight}>
            <th scope="row">{NODES[nodeOf(edge)].name}</th>
            <td>{signed(sample.values[edge.from])}</td>
            <td>{signed(sample.genome[edge.weight])}</td>
            <td>{signed(contribution(sample, edge))}</td>
          </tr>
        ))}
        {bias !== undefined && (
          <tr>
            <th scope="row" colSpan={3}>
              Bias
            </th>
            <td>{signed(bias)}</td>
          </tr>
        )}
      </tbody>
      {total !== undefined && (
        <tfoot>
          <tr>
            <th scope="row" colSpan={3}>
              Total
            </th>
            <td>{signed(total)}</td>
          </tr>
        </tfoot>
      )}
    </table>
  );
}
