using System.Collections.Concurrent;
using System.Text.Json.Serialization;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddEndpointsApiExplorer();
builder.Services.AddSwaggerGen(); // опционально

var app = builder.Build();

// Раздача статических файлов (index.html, CSS, JS)
app.UseDefaultFiles();
app.UseStaticFiles();

app.UseHttpsRedirection();

// ---------- Модели ----------
public record RegisterRequest(string Name);
public record RegisterResponse(string UserName, string GiftFor);
public record WishRequest(string Name, string Wish);
public record WishResponse(string Status);
public record WishResult(string Name, string Wish);

// ---------- Хранилище в памяти ----------
public static class SantaService
{
    private static readonly List<string> _participants = new();
    private static readonly Dictionary<string, string> _assignments = new();
    private static readonly Dictionary<string, string> _wishes = new();
    private static readonly object _lock = new();

    // Регистрация / получение подопечного
    public static RegisterResponse Register(string name)
    {
        lock (_lock)
        {
            name = name.Trim();
            if (string.IsNullOrWhiteSpace(name))
                throw new ArgumentException("Имя не может быть пустым.");

            bool isNew = !_participants.Contains(name);
            if (isNew)
            {
                _participants.Add(name);
                _wishes[name] = ""; // пустое пожелание по умолчанию
            }

            // Перераспределить, если участников >= 2
            if (_participants.Count >= 2)
                ReassignAll();

            string giftFor = _assignments.GetValueOrDefault(name, "");
            return new RegisterResponse(name, giftFor);
        }
    }

    // Алгоритм: shuffle + сдвиг на 1 (последний дарит первому)
    private static void ReassignAll()
    {
        if (_participants.Count < 2)
        {
            foreach (var p in _participants)
                _assignments[p] = "";
            return;
        }

        var shuffled = _participants.OrderBy(_ => Guid.NewGuid()).ToList();
        var newAssignments = new Dictionary<string, string>();
        for (int i = 0; i < shuffled.Count; i++)
        {
            var giver = shuffled[i];
            var receiver = shuffled[(i + 1) % shuffled.Count];
            newAssignments[giver] = receiver;
        }
        _assignments = newAssignments;
    }

    // Сохранить пожелание
    public static void SaveWish(string name, string wish)
    {
        lock (_lock)
        {
            name = name.Trim();
            if (!_participants.Contains(name))
                throw new KeyNotFoundException("Пользователь не зарегистрирован.");

            _wishes[name] = wish?.Trim() ?? "";
        }
    }

    // Получить пожелание по имени
    public static WishResult GetWish(string name)
    {
        lock (_lock)
        {
            name = name.Trim();
            if (!_participants.Contains(name))
                throw new KeyNotFoundException("Пользователь не найден.");

            string wish = _wishes.GetValueOrDefault(name, "");
            return new WishResult(name, wish);
        }
    }
}

// ---------- API Endpoints ----------
app.MapPost("/api/santa/register", (RegisterRequest req) =>
{
    try
    {
        var response = SantaService.Register(req.Name);
        return Results.Ok(response);
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.MapPost("/api/santa/wish", (WishRequest req) =>
{
    try
    {
        SantaService.SaveWish(req.Name, req.Wish);
        return Results.Ok(new WishResponse("wish saved"));
    }
    catch (KeyNotFoundException ex)
    {
        return Results.NotFound(new { error = ex.Message });
    }
    catch (ArgumentException ex)
    {
        return Results.BadRequest(new { error = ex.Message });
    }
});

app.MapGet("/api/santa/wish/{name}", (string name) =>
{
    try
    {
        var result = SantaService.GetWish(name);
        return Results.Ok(result);
    }
    catch (KeyNotFoundException ex)
    {
        return Results.NotFound(new { error = ex.Message });
    }
});

app.Run();