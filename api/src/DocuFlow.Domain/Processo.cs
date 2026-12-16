namespace DocuFlow.Domain;

public class Processo
{
    private readonly List<ItemChecklist> _itens = [];
    private readonly List<EventoProcesso> _historico = [];

    private Processo()
    {
    }

    public Guid Id { get; private set; }
    public string Numero { get; private set; } = string.Empty;
    public Guid ClienteId { get; private set; }
    public string Pais { get; private set; } = string.Empty;
    public string Servico { get; private set; } = string.Empty;
    public Guid? ResponsavelId { get; private set; }
    public DateTimeOffset CriadoEm { get; private set; }
    public DateTimeOffset UltimoContatoEm { get; private set; }

    public IReadOnlyCollection<ItemChecklist> Itens => _itens;
    public IReadOnlyCollection<EventoProcesso> Historico => _historico;

    public static Processo Abrir(string numero, Guid clienteId, string pais, string servico, Guid? responsavelId, DateTimeOffset agora)
    {
        if (string.IsNullOrWhiteSpace(pais) || string.IsNullOrWhiteSpace(servico))
        {
            throw new DomainException("País e serviço são obrigatórios.");
        }

        var processo = new Processo
        {
            Id = Guid.CreateVersion7(),
            Numero = numero,
            ClienteId = clienteId,
            Pais = pais.Trim(),
            Servico = servico.Trim(),
            ResponsavelId = responsavelId,
            CriadoEm = agora,
            UltimoContatoEm = agora,
        };

        processo.Registrar("Caso aberto.", AutorEvento.Equipe, agora);
        return processo;
    }

    public ItemChecklist AdicionarItem(string titulo, TipoDocumento tipo, string pessoa, bool exigeApostila, bool exigeTraducao, DateTimeOffset agora)
    {
        var item = ItemChecklist.Criar(Id, titulo, tipo, pessoa, exigeApostila, exigeTraducao, agora);
        _itens.Add(item);
        Registrar($"Item adicionado ao checklist: {item.Titulo} ({item.Pessoa}).", AutorEvento.Equipe, agora);
        return item;
    }

    public ItemChecklist ObterItem(Guid itemId) =>
        _itens.FirstOrDefault(i => i.Id == itemId) ?? throw new DomainException("Item não encontrado neste caso.");

    public void ReceberArquivo(Guid itemId, VersaoArquivo.Dados arquivo, AutorEvento autor, DateTimeOffset agora)
    {
        var item = ObterItem(itemId);
        var versao = item.ReceberVersao(arquivo, autor, agora);
        UltimoContatoEm = autor == AutorEvento.Cliente ? agora : UltimoContatoEm;
        var quem = autor == AutorEvento.Cliente ? "Cliente enviou" : "Equipe anexou";
        Registrar($"{quem}: {item.Titulo} ({item.Pessoa}), versão {versao.Numero}.", autor, agora);
    }

    public void EnviarParaConferencia(Guid itemId, DateTimeOffset agora)
    {
        var item = ObterItem(itemId);
        item.EnviarParaConferencia(agora);
        Registrar($"Enviado para conferência: {item.Titulo} ({item.Pessoa}).", AutorEvento.Equipe, agora);
    }

    public void Aprovar(Guid itemId, Guid revisorId, DateTimeOffset agora)
    {
        var item = ObterItem(itemId);
        item.Aprovar(revisorId, agora);
        Registrar($"Validação aprovada: {item.Titulo} ({item.Pessoa}).", AutorEvento.Equipe, agora);
    }

    public void SolicitarCorrecao(Guid itemId, string motivo, Guid revisorId, DateTimeOffset agora)
    {
        var item = ObterItem(itemId);
        item.SolicitarCorrecao(motivo, revisorId, agora);
        Registrar($"Correção solicitada: {item.Titulo} ({item.Pessoa}). Motivo: {motivo.Trim()}", AutorEvento.Equipe, agora);
    }

    public void Rejeitar(Guid itemId, string motivo, Guid revisorId, DateTimeOffset agora)
    {
        var item = ObterItem(itemId);
        item.Rejeitar(motivo, revisorId, agora);
        Registrar($"Documento rejeitado: {item.Titulo} ({item.Pessoa}). Motivo: {motivo.Trim()}", AutorEvento.Equipe, agora);
    }

    public void Registrar(string texto, AutorEvento autor, DateTimeOffset agora) =>
        _historico.Add(EventoProcesso.Criar(Id, texto, autor, agora));

    public int Pendentes => _itens.Count(i => i.Status is StatusItem.Pendente or StatusItem.Corrigir or StatusItem.Rejeitado);

    public bool DocumentacaoCompleta => _itens.Count > 0 && _itens.All(i => i.Status == StatusItem.Aprovado);
}
