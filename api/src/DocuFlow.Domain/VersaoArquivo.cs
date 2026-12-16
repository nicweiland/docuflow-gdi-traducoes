namespace DocuFlow.Domain;

public class VersaoArquivo
{
    public static readonly long TamanhoMaximoBytes = 25 * 1024 * 1024;

    public static readonly IReadOnlySet<string> TiposPermitidos = new HashSet<string>(StringComparer.OrdinalIgnoreCase)
    {
        "application/pdf",
        "image/jpeg",
        "image/png",
    };

    private VersaoArquivo()
    {
    }

    public Guid Id { get; private set; }
    public Guid ItemId { get; private set; }
    public int Numero { get; private set; }
    public string NomeOriginal { get; private set; } = string.Empty;
    public string ChaveArmazenamento { get; private set; } = string.Empty;
    public string TipoConteudo { get; private set; } = string.Empty;
    public long TamanhoBytes { get; private set; }
    public string HashSha256 { get; private set; } = string.Empty;
    public AutorEvento Autor { get; private set; }
    public DateTimeOffset EnviadoEm { get; private set; }

    public sealed record Dados(string NomeOriginal, string ChaveArmazenamento, string TipoConteudo, long TamanhoBytes, string HashSha256);

    internal static VersaoArquivo Criar(Guid itemId, int numero, Dados dados, AutorEvento autor, DateTimeOffset agora)
    {
        if (!TiposPermitidos.Contains(dados.TipoConteudo))
        {
            throw new DomainException("Tipo de arquivo não permitido. Envie PDF, JPG ou PNG.");
        }

        if (dados.TamanhoBytes is <= 0 || dados.TamanhoBytes > TamanhoMaximoBytes)
        {
            throw new DomainException("O arquivo deve ter até 25 MB.");
        }

        return new VersaoArquivo
        {
            Id = Guid.CreateVersion7(),
            ItemId = itemId,
            Numero = numero,
            NomeOriginal = Path.GetFileName(dados.NomeOriginal),
            ChaveArmazenamento = dados.ChaveArmazenamento,
            TipoConteudo = dados.TipoConteudo,
            TamanhoBytes = dados.TamanhoBytes,
            HashSha256 = dados.HashSha256,
            Autor = autor,
            EnviadoEm = agora,
        };
    }
}
