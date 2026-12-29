import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { streamText, generateText } from 'ai';
import { llama } from '@react-native-ai/llama';

// Путь к файлу, который ты закинул через adb push
const MODEL_PATH = '/sdcard/Android/data/com.anonymous.myapp/files/qwen2.5-0.5b-instruct-q4_k_m.gguf';

type Msg = { id: string; role: 'user' | 'assistant'; text: string };
type Status = 'loading' | 'ready' | 'error';

export default function ChatScreen() {
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);

  const modelRef = useRef<any>(null);

  useEffect(() => {
    let cancelled = false;

    async function init() {
      try {
        setStatus('loading');
        setError(null);

        console.log('MODEL PATH:', MODEL_PATH);
        console.log('BEFORE PREPARE');

        const model = llama.languageModel(MODEL_PATH);
        await model.prepare();

        console.log('AFTER PREPARE');

        if (cancelled) return;

        modelRef.current = model;
        setStatus('ready');
      } catch (e) {
        console.error('PREPARE ERROR:', e);
        if (!cancelled) {
          setStatus('error');
          setError(
            e instanceof Error ? e.message : 'Не удалось загрузить модель'
          );
        }
      }
    }

    init();
    return () => {
      cancelled = true;
    };
  }, []);

  async function send() {
    const text = input.trim();
    if (!text || sending || status !== 'ready' || !modelRef.current) return;

    const userMsg: Msg = { id: Date.now().toString(), role: 'user', text };
    const assistantId = (Date.now() + 1).toString();
    const assistantMsg: Msg = { id: assistantId, role: 'assistant', text: '' };

    setMessages((prev) => [...prev, userMsg, assistantMsg]);
    setInput('');
    setSending(true);

    try {
      const model = modelRef.current;
      const history = [...messages, userMsg].map((m) => ({
        role: m.role,
        content: m.text,
      }));

      let gotText = false;

      const result = streamText({
        model,
        system: 'Отвечай кратко и по делу.',
        messages: history as any,
      });

      for await (const part of result.fullStream) {
        if (part.type === 'text-delta') {
          gotText = true;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: m.text + part.text } : m
            )
          );
        }
      }

      if (!gotText) {
        const { text: answer } = await generateText({
          model,
          system: 'Отвечай кратко и по делу.',
          messages: history as any,
        });
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: answer } : m
          )
        );
      }
    } catch (e) {
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                text: `Ошибка: ${e instanceof Error ? e.message : 'неизвестно'}`,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  }

  if (status === 'loading') {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#2f95dc" />
        <Text style={styles.statusText}>Загрузка модели в память...</Text>
      </View>
    );
  }

  if (status === 'error') {
    return (
      <View style={styles.center}>
        <Text style={styles.errorText}>Ошибка: {error}</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={styles.banner}>
        <Text style={styles.bannerText}>
          On-device · Llama (Qwen2.5 0.5B)
        </Text>
      </View>

      <FlatList
        data={messages}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        renderItem={({ item }) => (
          <View
            style={[
              styles.bubble,
              item.role === 'user' ? styles.userBubble : styles.assistantBubble,
            ]}
          >
            <Text
              style={[
                styles.bubbleText,
                item.role === 'user' ? styles.userText : styles.assistantText,
              ]}
            >
              {item.text || '…'}
            </Text>
          </View>
        )}
      />

      <View style={styles.inputRow}>
        <TextInput
          style={styles.input}
          value={input}
          onChangeText={setInput}
          placeholder="Напиши сообщение..."
          editable={!sending}
        />
        <Pressable
          style={[
            styles.sendBtn,
            (sending || !input.trim()) && styles.sendDisabled,
          ]}
          onPress={send}
          disabled={sending || !input.trim()}
        >
          <Text style={styles.sendText}>{sending ? '…' : 'Send'}</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#fff' },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    backgroundColor: '#fff',
  },
  statusText: { marginTop: 12, fontSize: 16, color: '#666' },
  errorText: {
    color: '#c0392b',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 16,
  },
  banner: {
    backgroundColor: '#e8f4f8',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#cde',
  },
  bannerText: { fontSize: 12, color: '#0f7378', fontWeight: '600' },
  list: { padding: 16, flexGrow: 1 },
  bubble: {
    maxWidth: '80%',
    padding: 12,
    borderRadius: 16,
    marginBottom: 10,
  },
  userBubble: { alignSelf: 'flex-end', backgroundColor: '#2f95dc' },
  assistantBubble: { alignSelf: 'flex-start', backgroundColor: '#f0f0f0' },
  bubbleText: { fontSize: 15, lineHeight: 20 },
  userText: { color: '#fff' },
  assistantText: { color: '#222' },
  inputRow: {
    flexDirection: 'row',
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: '#eee',
    gap: 8,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ccc',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  sendBtn: {
    backgroundColor: '#2f95dc',
    borderRadius: 20,
    paddingHorizontal: 18,
    justifyContent: 'center',
  },
  sendDisabled: { opacity: 0.4 },
  sendText: { color: '#fff', fontWeight: '700' },
});