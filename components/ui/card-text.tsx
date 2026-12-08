export function CardText({ name, description, host, emphasizeName = false }: {
  name: string; description: string; host?: string; emphasizeName?: boolean;
}) {
  const Name = emphasizeName ? "strong" : "span";
  return <span className="tools-card-copy">
    <Name className="tools-card-name">{name}</Name>
    <span className="tools-card-desc">{description}</span>
    {host !== undefined && <span className="tools-card-host">{host}</span>}
  </span>;
}
