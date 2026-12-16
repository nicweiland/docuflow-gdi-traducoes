namespace DocuFlow.Domain;

public class ItemChecklist
{
    private readonly List<VersaoArquivo> _versoes = [];

    private ItemChecklist()
    {
    }

    public Guid Id { get; private set; }
    public Guid ProcessoId { get; private set; }
    public string Titulo { get; private set; } = string.Empty;
    public TipoDocumento Tipo { get; private set; }
    public string Pessoa { get; private set; } = string.Empty;
    public StatusItem Status { get; private set; } = StatusItem.Pendente;
    public bool ExigeApostila { get; private set; }
    public bool ExigeTraducao { get; private set; }
    public string? MotivoCorrecao { get; private set; }
    public Guid? RevisorId { get; private set; }
    public DateTimeOffset AtualizadoEm { get; private set; }

    public IReadOnlyCollection<VersaoArquivo> Versoes => _versoes;

    internal static ItemChecklist Criar(Guid processoId, string titulo, TipoDocumento tipo, string pessoa, bool exigeApostila, bool exigeTraducao, DateTimeOffset agora)
    {
        titulo = titulo.Trim();
        pessoa = pessoa.Trim();

        if (titulo.Length is 0 or > 120)
        {
            throw new DomainException("Título do item é obrigatório e deve ter até 120 caracteres.");
        }

        if (pessoa.Length is 0 or > 80)
        {
            throw new DomainException("Pessoa é obrigatória e deve ter até 80 caracteres.");
        }

        return new ItemChecklist
        {
            Id = Guid.CreateVersion7(),
            ProcessoId = processoId,
            Titulo = titulo,
            Tipo = tipo,
            Pessoa = pessoa,
            ExigeApostila = exigeApostila,
            ExigeTraducao = exigeTraducao,
            AtualizadoEm = agora,
        };
    }

    internal VersaoArquivo ReceberVersao(VersaoArquivo.Dados dados, AutorEvento autor, DateTimeOffset agora)
    {
        var versao = VersaoArquivo.Criar(Id, _versoes.Count + 1, dados, autor, agora);
        _versoes.Add(versao);
        Status = StatusItem.Recebido;
        MotivoCorrecao = null;
        AtualizadoEm = agora;
        return versao;
    }

    internal void EnviarParaConferencia(DateTimeOffset agora)
    {
        if (Status != StatusItem.Recebido)
        {
            throw new DomainException("Só é possível conferir um item que já foi recebido.");
        }

        Status = StatusItem.Conferencia;
        AtualizadoEm = agora;
    }

    internal void Aprovar(Guid revisorId, DateTimeOffset agora)
    {
        if (Status != StatusItem.Conferencia)
        {
            throw new DomainException("Só é possível aprovar um item em conferência.");
        }

        Status = StatusItem.Aprovado;
        RevisorId = revisorId;
        MotivoCorrecao = null;
        AtualizadoEm = agora;
    }

    internal void SolicitarCorrecao(string motivo, Guid revisorId, DateTimeOffset agora) =>
        Devolver(StatusItem.Corrigir, motivo, revisorId, agora);

    internal void Rejeitar(string motivo, Guid revisorId, DateTimeOffset agora) =>
        Devolver(StatusItem.Rejeitado, motivo, revisorId, agora);

    private void Devolver(StatusItem novoStatus, string motivo, Guid revisorId, DateTimeOffset agora)
    {
        ExigirEmConferencia();
        motivo = motivo.Trim();

        if (motivo.Length is 0 or > 500)
        {
            throw new DomainException("Informe o motivo, com até 500 caracteres.");
        }

        Status = novoStatus;
        MotivoCorrecao = motivo;
        RevisorId = revisorId;
        AtualizadoEm = agora;
    }

    private void ExigirEmConferencia()
    {
        if (Status != StatusItem.Conferencia)
        {
            throw new DomainException("A ação só vale para um item em conferência.");
        }
    }
}
