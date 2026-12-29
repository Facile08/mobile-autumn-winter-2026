import { useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { isMine } from '../api';
import { usePostsStore } from '../store/postsStore';

export default function PostViewScreen({ route, navigation }: any) {
  const id = route.params.id as number;

  const post = usePostsStore((s) => s.posts.find((p) => p.id === id));
  const removePost = usePostsStore((s) => s.removePost);

  const [deleting, setDeleting] = useState(false);

  if (!post) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Пост не найден</Text>
      </View>
    );
  }

  function onPressDelete() {
    if (deleting) return;
    Alert.alert('Удалить пост?', 'Точно удалить?', [
      { text: 'Отмена', style: 'cancel' },
      {
        text: 'Удалить',
        style: 'destructive',
        onPress: () => onDelete(post!.id),
      },
    ]);
  }

  async function onDelete(postId: number) {
    if (deleting) return;
    setDeleting(true);
    try {
      await removePost(postId);
      navigation.goBack();
    } catch (e) {
      Alert.alert('Ошибка', e instanceof Error ? e.message : 'Не удалось удалить');
      setDeleting(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>{post.title}</Text>
      <Text style={styles.body}>{post.content}</Text>
      <Text style={styles.meta}>ID: #{post.id}</Text>
      <Text style={styles.meta}>Создан: {post.created_at}</Text>
      <Text style={styles.meta}>Обновлён: {post.updated_at}</Text>

      {isMine(post) && (
        <View style={styles.actions}>
          <Pressable
            style={[styles.btn, deleting && styles.btnDisabled]}
            onPress={() => navigation.navigate('EditPost', { id: post.id })}
            disabled={deleting}
          >
            <Text style={styles.btnText}>Изменить</Text>
          </Pressable>
          <Pressable
            style={[styles.btnDanger, deleting && styles.btnDisabled]}
            onPress={onPressDelete}
            disabled={deleting}
          >
            <Text style={styles.btnText}>
              {deleting ? 'Удаление…' : 'Удалить'}
            </Text>
          </Pressable>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
    padding: 24,
  },
  container: { padding: 24, backgroundColor: '#fff', flexGrow: 1 },
  title: { fontSize: 22, fontWeight: '700', marginBottom: 12, color: '#222' },
  body: { fontSize: 16, lineHeight: 24, color: '#444', marginBottom: 20 },
  meta: { fontSize: 12, color: '#999', marginBottom: 4 },
  actions: { gap: 12, marginTop: 24 },
  btn: {
    backgroundColor: '#3498db',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnDanger: {
    backgroundColor: '#b00020',
    padding: 14,
    borderRadius: 12,
    alignItems: 'center',
  },
  btnDisabled: { opacity: 0.4 },
  btnText: { color: '#fff', fontWeight: '600', fontSize: 16 },
  error: { color: '#c00', fontSize: 16, textAlign: 'center' },
});