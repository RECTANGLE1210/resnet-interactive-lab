const papers = [
  ['Deep Residual Learning for Image Recognition', 'He, Zhang, Ren, Sun · CVPR 2016', 'https://arxiv.org/abs/1512.03385'],
  ['Visualizing the Loss Landscape of Neural Nets', 'Li, Xu, Taylor, Studer, Goldstein · NeurIPS 2018', 'https://github.com/tomgoldstein/loss-landscape'],
]

export function Refs() {
  return papers.map(([title, authors, url]) => <a key={url} href={url} className="rounded-lg border border-line bg-surf p-4 hover:border-r20"><div className="font-medium">{title}</div><div className="text-sm text-tx3">{authors}</div></a>)
}
