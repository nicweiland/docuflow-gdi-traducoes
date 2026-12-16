namespace DocuFlow.Domain;

public class RegistroAuditoria
{
    private RegistroAuditoria()
    {
    }

    public Guid Id { get; private set; }
    public DateTimeOffset Quando { get; private set; }
    public Guid? UsuarioId { get; private set; }
    public string Acao { get; private set; } = string.Empty;
    public string Entidade { get; private set; } = string.Empty;
    public string? EntidadeId { get; private set; }
    public string? Origem { get; private set; }

    public static RegistroAuditoria Criar(Guid? usuarioId, string acao, string entidade, string? entidadeId, string? origem, DateTimeOffset agora) => new()
    {
        Id = Guid.CreateVersion7(),
        Quando = agora,
        UsuarioId = usuarioId,
        Acao = acao,
        Entidade = entidade,
        EntidadeId = entidadeId,
        Origem = origem,
    };
}
