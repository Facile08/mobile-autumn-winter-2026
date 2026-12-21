import { useCallback, useMemo, useState } from "react";
import {
  View,
  Text,
  FlatList,
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { getPosts, createPost, Post } from "../src/api";
import { useNavigation, useFocusEffect } from "@react-navigation/native";
import { useAuth } from "../src/context/AuthContext";

const MY_POSTS_KEY = "myCreatedPostIds";

export default function PostsScreen() {
  const { user, isAuthenticated } = useAuth();
  const [posts, setPosts] = useState<Post[]>([]);
  const [myLocalIds, setMyLocalIds] = useState<number[]>([]);
  const [onlyMine, setOnlyMine] = useState(false);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Состояния для модального окна создания поста
  const [modalVisible, setModalVisible] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [creating, setCreating] = useState(false);

  const navigation = useNavigation<any>();

  async function load(showLoader = true) {
    if (showLoader) setLoading(true);
    setError(null);
    try {
      const [data, rawLocalIds] = await Promise.all([
        getPosts(),
        AsyncStorage.getItem(MY_POSTS_KEY),
      ]);
      setPosts(data);
      setMyLocalIds(rawLocalIds ? JSON.parse(rawLocalIds) : []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Не удалось загрузить");
    } finally {
      if (showLoader) setLoading(false);
    }
  }

  // Обновляем список при каждом фокусе на экране
  useFocusEffect(
    useCallback(() => {
      load(posts.length === 0);
    }, [posts.length]),
  );

  // Фильтруем посты в зависимости от выбранного режима
  const visiblePosts = useMemo(() => {
    if (!onlyMine) return posts;
    if (!isAuthenticated || !user) return [];

    return posts.filter(
      (item) =>
        myLocalIds.includes(item.id),
    );
  }, [onlyMine, posts, isAuthenticated, user, myLocalIds]);

  async function handleCreate() {
    if (!title.trim() || !content.trim()) {
      Alert.alert("Ошибка", "Заполните заголовок и текст поста");
      return;
    }

    setCreating(true);
    try {
      const newPost = await createPost({
        title: title.trim(),
        content: content.trim(),
      });
      setPosts((prev) => [newPost, ...prev]);
      setMyLocalIds((prev) =>
        prev.includes(newPost.id) ? prev : [...prev, newPost.id],
      );
      setTitle("");
      setContent("");
      setModalVisible(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Не удалось создать пост";
      if (msg.includes("авторизованы") || msg.includes("Сессия истекла")) {
        setModalVisible(false);
        Alert.alert("Требуется вход", msg, [
          { text: "Отмена", style: "cancel" },
          { text: "Войти", onPress: () => navigation.navigate("Login") },
        ]);
      } else {
        Alert.alert("Ошибка", msg);
      }
    } finally {
      setCreating(false);
    }
  }

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>{error}</Text>
        <Pressable style={styles.btn} onPress={() => load()}>
          <Text style={styles.btnText}>Повторить</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        refreshing={refreshing}
        onRefresh={async () => {
          setRefreshing(true);
          await load(false);
          setRefreshing(false);
        }}
        data={visiblePosts}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.headerBlock}>
            {isAuthenticated ? (
              <>
                <Pressable
                  style={styles.createBtn}
                  onPress={() => setModalVisible(true)}
                >
                  <Text style={styles.btnText}>+ Новый пост</Text>
                </Pressable>

                {/* Переключатель фильтра "Все" / "Только мои" */}
                <View style={styles.filterRow}>
                  <Pressable
                    style={[
                      styles.filterTab,
                      !onlyMine && styles.filterTabActive,
                    ]}
                    onPress={() => setOnlyMine(false)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        !onlyMine && styles.filterTextActive,
                      ]}
                    >
                      Все посты
                    </Text>
                  </Pressable>

                  <Pressable
                    style={[
                      styles.filterTab,
                      onlyMine && styles.filterTabActive,
                    ]}
                    onPress={() => setOnlyMine(true)}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        onlyMine && styles.filterTextActive,
                      ]}
                    >
                      Только мои
                    </Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <Pressable
                style={[styles.createBtn, styles.loginPromptBtn]}
                onPress={() => navigation.navigate("Login")}
              >
                <Text style={styles.loginPromptText}>
                  Войдите, чтобы создать пост
                </Text>
              </Pressable>
            )}
          </View>
        }
        ListEmptyComponent={
          <Text style={styles.empty}>
            {onlyMine ? "У вас пока нет своих постов" : "Постов нет"}
          </Text>
        }
        renderItem={({ item }) => {
          const isEdited =
            item.updated_at &&
            Math.abs(
              new Date(item.updated_at).getTime() -
                new Date(item.created_at).getTime(),
            ) > 1000;

          return (
            <Pressable
              style={styles.card}
              onPress={() => navigation.navigate("PostView", { id: item.id })}
            >
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.content}>{item.content}</Text>
              {item.created_at && (
                <Text style={styles.date}>
                  {new Date(item.created_at).toLocaleString("ru-RU")}
                  {isEdited ? " (ред.)" : ""}
                </Text>
              )}
            </Pressable>
          );
        }}
      />

      {/* Модальное окно создания поста */}
      <Modal visible={modalVisible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Новый пост</Text>

            <TextInput
              style={styles.input}
              placeholder="Заголовок"
              value={title}
              onChangeText={setTitle}
              editable={!creating}
            />

            <TextInput
              style={[styles.input, styles.textArea]}
              placeholder="Текст поста"
              value={content}
              onChangeText={setContent}
              multiline
              textAlignVertical="top"
              editable={!creating}
            />

            <View style={styles.modalActions}>
              <Pressable
                style={[styles.btn, styles.cancelBtn]}
                onPress={() => setModalVisible(false)}
                disabled={creating}
              >
                <Text style={styles.cancelBtnText}>Отмена</Text>
              </Pressable>

              <Pressable
                style={styles.btn}
                onPress={handleCreate}
                disabled={creating}
              >
                <Text style={styles.btnText}>
                  {creating ? "Сохранение..." : "Создать"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#fff" },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  list: { padding: 16, gap: 12 },
  headerBlock: { gap: 10, marginBottom: 4 },
  createBtn: {
    backgroundColor: "#111",
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
  },
  loginPromptBtn: {
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
  },
  loginPromptText: {
    color: "#111",
    fontWeight: "600",
  },

  // Стили переключателя фильтра
  filterRow: {
    flexDirection: "row",
    backgroundColor: "#f4f4f5",
    borderRadius: 10,
    padding: 4,
    gap: 4,
  },
  filterTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: "center",
  },
  filterTabActive: {
    backgroundColor: "#fff",
    shadowColor: "#000",
    shadowOpacity: 0.06,
    shadowRadius: 4,
    elevation: 1,
  },
  filterText: {
    fontSize: 14,
    fontWeight: "500",
    color: "#666",
  },
  filterTextActive: {
    color: "#111",
    fontWeight: "700",
  },

  card: { backgroundColor: "#f4f4f5", borderRadius: 12, padding: 14 },
  title: { fontSize: 17, fontWeight: "700", marginBottom: 4 },
  content: { fontSize: 15, color: "#333" },
  date: { fontSize: 12, color: "#888", marginTop: 8 },
  error: { color: "#c00", marginBottom: 12, textAlign: "center" },
  empty: { textAlign: "center", color: "#888", marginTop: 40 },
  btn: {
    backgroundColor: "#111",
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  btnText: { color: "#fff", fontWeight: "600" },
  // Стили модального окна
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "center",
    padding: 16,
  },
  modalCard: {
    backgroundColor: "#fff",
    borderRadius: 16,
    padding: 20,
    gap: 12,
  },
  modalTitle: { fontSize: 18, fontWeight: "700", marginBottom: 4 },
  input: {
    borderWidth: 1,
    borderColor: "#ddd",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
  },
  textArea: {
    height: 110,
  },
  modalActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 8,
  },
  cancelBtn: {
    backgroundColor: "#e4e4e7",
  },
  cancelBtnText: {
    color: "#111",
    fontWeight: "600",
  },
});
