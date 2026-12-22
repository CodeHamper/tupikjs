import { fireEvent, render, screen, userEvent, waitFor } from '@testing-library/react-native';
import { AccessibilityInfo } from 'react-native';
import { App } from '../src/App';
import { api } from '../src/api/client';

// These tests render the published build of @tupik/ui-native (dist/) on the JavaScript of React Native, iOS preset.

async function openApp() {
  await render(<App />);
  await screen.findByRole('button', { name: /^Pão de queijo/ });
}

async function press(name: string | RegExp) {
  await userEvent.press(screen.getByRole('button', { name }));
}

describe('catalog', () => {
  it('waits with a named busy region, then lists the products of the API', async () => {
    let answer: () => void = () => undefined;
    const ready = new Promise<void>((resolve) => {
      answer = resolve;
    });
    const get = api.get.bind(api);
    jest.spyOn(api, 'get').mockImplementationOnce((async (path: '/products') => {
      await ready;
      return get(path);
    }) as never);
    await render(<App />);
    expect(screen.getByLabelText('Carregando os produtos')).toBeBusy();
    answer();
    expect(await screen.findByRole('button', { name: /^Pão de fermentação natural, R\$\s28,00$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Sonho de creme.*em falta$/ })).toBeOnTheScreen();
  });

  it('filters with the tabs', async () => {
    await openApp();
    expect(screen.getByRole('tab', { name: 'Todos' })).toBeSelected();
    await userEvent.press(screen.getByRole('tab', { name: 'Doces' }));
    expect(screen.getByRole('tab', { name: 'Doces' })).toBeSelected();
    expect(screen.queryByRole('button', { name: /^Pão de queijo/ })).toBeNull();
    expect(screen.getByRole('button', { name: /^Bolo de fubá/ })).toBeOnTheScreen();
  });

  it('says what failed and loads again', async () => {
    const offline = { ok: false, kind: 'network', error: new Error('offline'), response: undefined };
    const get = jest.spyOn(api, 'get').mockResolvedValueOnce(offline as never);
    await render(<App />);
    expect(await screen.findByText('Os produtos não carregaram.')).toBeOnTheScreen();
    get.mockRestore();
    await press('Tentar de novo');
    expect(await screen.findByRole('button', { name: /^Pão de queijo/ })).toBeOnTheScreen();
  });
});

describe('product', () => {
  it('switches the sections, and opens and closes the sheet', async () => {
    await openApp();
    await press(/^Pão de queijo/);
    expect(screen.getByRole('heading', { name: 'Pão de queijo' })).toBeOnTheScreen();
    await userEvent.press(screen.getByRole('tab', { name: 'Ingredientes' }));
    expect(screen.getByText(/Polvilho azedo/)).toBeOnTheScreen();
    await press('Como funciona a entrega');
    expect(screen.getByText(/sete da manhã/)).toBeOnTheScreen();
    // Without it, the modal of iOS turns the app to portrait.
    expect(JSON.stringify(screen.toJSON())).toContain('"supportedOrientations":["portrait","portrait-upside-down","landscape"');
    await press('Entendi');
    await waitFor(() => expect(screen.queryByText(/sete da manhã/)).toBeNull());
    await press('Voltar');
    expect(screen.getByRole('heading', { name: 'Encomendas' })).toBeOnTheScreen();
  });

  it('confirms in a toast, spoken on iOS', async () => {
    const speak = jest.spyOn(AccessibilityInfo, 'announceForAccessibility');
    await openApp();
    await press(/^Sonho de creme/);
    await press('Avisar quando voltar');
    expect(screen.getByText('Aviso criado')).toBeOnTheScreen();
    expect(speak).toHaveBeenCalledWith('Aviso criado. Vamos escrever quando Sonho de creme voltar.');
  });
});

describe('order', () => {
  async function openForm() {
    await openApp();
    await press(/^Pão de queijo/);
    await press('Encomendar');
  }

  async function choosePeriod() {
    await press(/^Horário/);
    await userEvent.press(screen.getByRole('radio', { name: 'Tarde, Das 14h às 17h' }));
    expect(screen.getByRole('button', { name: /^Horário/ })).toHaveAccessibilityValue({ text: 'Tarde' });
  }

  it('shows the messages of the Standard Schema, in the name of each field', async () => {
    await openForm();
    await press('Enviar pedido');
    expect(await screen.findByText('Escreva o nome de quem vai receber.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Quem vai receber, obrigatório, inválido: Escreva o nome de quem vai receber.')).toBeOnTheScreen();
    expect(screen.getByLabelText(/^E-mail, obrigatório, inválido: Escreva um e-mail completo/)).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Dia da entrega, obrigatório, inválido: Escolha o dia da entrega\.$/ })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: /^Horário, obrigatório, inválido: Escolha o horário da entrega\.$/ })).toBeOnTheScreen();
  });

  it('changes the quantity as one adjustable control, inside the limits', async () => {
    await openForm();
    const quantity = screen.getByRole('adjustable', { name: 'Quantidade' });
    expect(quantity).toHaveAccessibilityValue({ text: '1' });
    await fireEvent(quantity, 'accessibilityAction', { nativeEvent: { actionName: 'decrement' } });
    expect(quantity).toHaveAccessibilityValue({ text: '1' });
    await fireEvent(quantity, 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(quantity).toHaveAccessibilityValue({ text: '2' });
  });

  it('sends a valid order through the typed client and says its number', async () => {
    await openForm();
    await userEvent.type(screen.getByLabelText(/^Quem vai receber/), 'Ana Lima');
    await userEvent.type(screen.getByLabelText(/^E-mail/), 'ana@exemplo.com');
    await press(/^Dia da entrega/);
    await press('Próximo mês');
    const days = screen.getAllByRole('button', { name: /^(segunda|terça|quarta|quinta|sexta)-feira, / });
    await userEvent.press(days[0] as (typeof days)[number]);
    const field = screen.getByRole('button', { name: /^Dia da entrega/ });
    expect(field).toHaveAccessibilityValue({ text: /^\d{1,2} de \S+ de \d{4}$/ });
    await choosePeriod();
    await press('Enviar pedido');
    await waitFor(() => expect(screen.getByText(/^Pedido 10\d\d feito$/)).toBeOnTheScreen());
    expect(screen.getByRole('heading', { name: 'Encomendas' })).toBeOnTheScreen();
  });

  it('shows the problem the API answers', async () => {
    jest.spyOn(api, 'post').mockResolvedValueOnce({
      ok: false,
      kind: 'problem',
      error: { type: 'about:blank', title: 'Este produto está em falta', status: 409, code: 'PRODUCT_UNAVAILABLE' },
      response: new Response(null, { status: 409 }),
    } as never);
    await openForm();
    await userEvent.type(screen.getByLabelText(/^Quem vai receber/), 'Ana Lima');
    await userEvent.type(screen.getByLabelText(/^E-mail/), 'ana@exemplo.com');
    await press(/^Dia da entrega/);
    await press('Próximo mês');
    await userEvent.press(screen.getAllByRole('button', { name: /^terça-feira, / })[0] as ReturnType<typeof screen.getByRole>);
    await choosePeriod();
    await press('Enviar pedido');
    expect(await screen.findByText('Este produto está em falta')).toBeOnTheScreen();
  });
});

describe('search and appearance', () => {
  it('finds a screen by a keyword without accents and opens it', async () => {
    await openApp();
    await press('Buscar');
    await userEvent.type(screen.getByLabelText('Tela ou produto'), 'inicio');
    expect(screen.getByText('1 resultado')).toBeOnTheScreen();
    await fireEvent.changeText(screen.getByLabelText('Tela ou produto'), 'escuro');
    // The header, behind the sheet, has a button with the same name: the result is the last one.
    await userEvent.press(screen.getAllByRole('button', { name: 'Aparência' }).at(-1) as ReturnType<typeof screen.getByRole>);
    expect(screen.getByRole('heading', { name: 'Aparência' })).toBeOnTheScreen();
  });

  it('names each switch and says its state', async () => {
    await openApp();
    await press('Aparência');
    const control = screen.getByRole('switch', { name: 'Fornada nova' });
    expect(control).not.toBeChecked();
    await userEvent.press(control);
    expect(control).toBeChecked();
  });

  it('changes the scheme and the brand', async () => {
    await openApp();
    await press('Aparência');
    await userEvent.press(screen.getByRole('tab', { name: 'Escuro' }));
    expect(screen.getByRole('tab', { name: 'Escuro' })).toBeSelected();
    expect(screen.getByRole('heading', { name: 'Aparência' })).toHaveStyle({ color: '#f8fafd' });
    await press('violet');
    expect(screen.getByRole('button', { name: 'Enviando' })).toBeBusy();
    expect(screen.getByRole('button', { name: 'Bloqueado' })).toBeDisabled();
  });
});
