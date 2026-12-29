import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { usePostsStore } from '../store/postsStore';

export default function EditPostScreen({ route, navigation }: any) {
  const id = route.params.id as number;

  const post = usePostsStore((s) => s.posts.find((p) => p.id === id));
  const editPost = usePostsStore((s) => s.editPost);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (post) {
      setTitle(post.title);
      setContent(post.content);
    }
  }, [post]);

  const canSave = title.trim() !== '' && content.trim() !== '' && !saving;

  async function onSave() {
    if (!canSave) return;
    setSaving(true);
    try {
      await editPost(id, title.trim(), content.trim());
      navigation.goBack();
    } catch (e) {
      Alert.alert('Ошибка', e instanceof Error ? e.message : 'Не удалось сохранить');
    } finally {
      setSaving(false);
    }
  }

  if (!post) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Пост не найден</Text>
        <Pressable style={styles.btn} onPress={() => navigation.goBack()}>
          <Text style={styles.btnText}>Назад</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <TextInput
        style={styles.input}
        placeholder="Заголовок (оставь фамилию)"
        value={title}
        onChangeText={setTitle}
        editable={!saving}
      />
      <TextInput
        style={[styles.input, styles.multiline]}
        placeholder="Текст поста"
        value={content}
        onChangeText={setContent}
        multiline
        editable={!saving}
      />
      <Pressable
        style={[styles.btn, !canSave && styles.btnDisabled]}
        onPress={onSave}
        disabled={!canSave}
      >
        {saving ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.btnText}>Сохранить</Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  container: { flex: 1, padding: 16, gap: 12, backgroundColor: '#fff' },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
  },
  multiline: { minHeight: 120, textAlignVertical: 'top' },
  btn: {
    backgroundColor: '#111',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  error: { color: '#c00', marginBottom: 12, textAlign: 'center' },
});