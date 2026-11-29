import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, StyleSheet, Text, View } from 'react-native';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CustomButton } from '../components/CustomButton';
import { RootStackParamList } from '../navigation/types';
import { api } from '../services/api';
import { colors } from '../theme';
import { FavoriteMeal } from '../types';

export function FavoriteMealsScreen({ route, navigation }: NativeStackScreenProps<RootStackParamList, 'FavoriteMeals'>) {
  const { date } = route.params;
  const [favorites, setFavorites] = useState<FavoriteMeal[]>([]);
  const [page, setPage] = useState(0);
  const [last, setLast] = useState(true);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);
  const busy = useRef(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.getFavoriteMeals({ page, size: 20 }).then(response => {
      if (!response.success || !response.data) throw new Error(response.message);
      if (active) {
        setFavorites(response.data.content);
        setLast(response.data.last);
      }
    }).catch(() => {
      if (active) setError('Không thể tải bữa yêu thích.');
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [page, reload]);

  const mutate = async (favorite: FavoriteMeal, remove: boolean) => {
    if (busy.current) return;
    busy.current = true;
    setBusyId(favorite.id);
    try {
      if (remove) {
        const response = await api.deleteFavoriteMeal(favorite.id);
        if (!response.success) throw new Error(response.message);
        if (favorites.length === 1 && page > 0) setPage(page - 1);
        else setReload(value => value + 1);
      } else {
        const response = await api.quickLogFavoriteMeal(favorite.id, { mealDate: date });
        if (!response.success) throw new Error(response.message);
        navigation.goBack();
      }
    } catch {
      Alert.alert('Không thể lưu thay đổi', 'Vui lòng thử lại.');
    } finally {
      busy.current = false;
      setBusyId(null);
    }
  };

  const confirm = (favorite: FavoriteMeal, remove: boolean) => {
    Alert.alert(
      remove ? 'Xóa bữa yêu thích' : 'Ghi vào nhật ký',
      remove ? favorite.name : `${favorite.name} • ${date}`,
      [
        { text: 'Hủy', style: 'cancel' },
        { text: remove ? 'Xóa' : 'Ghi bữa ăn', style: remove ? 'destructive' : 'default', onPress: () => void mutate(favorite, remove) },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.screen}>
      <CustomButton title="Quay lại nhật ký" testID="favorites-back" variant="outline" onPress={navigation.goBack} />
      <Text style={styles.title}>Bữa ăn yêu thích</Text>
      {loading ? <ActivityIndicator accessibilityLabel="Đang tải bữa yêu thích" color={colors.primary} /> :
        error ? <CustomButton title="Không thể tải. Thử lại" testID="favorites-retry" onPress={() => setReload(value => value + 1)} /> :
          <FlatList
            data={favorites}
            keyExtractor={item => String(item.id)}
            ListEmptyComponent={<Text style={styles.detail}>Chưa lưu bữa yêu thích nào.</Text>}
            renderItem={({ item }) => (
              <View style={styles.card}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.detail}>{item.mealTypeDisplayName} · {Math.round(item.totalCalories)} kcal · {item.itemsCount} món</Text>
                <CustomButton title="Ghi vào nhật ký" testID={`log-favorite-${item.id}`} disabled={busyId !== null} onPress={() => confirm(item, false)} />
                <CustomButton title="Xóa khỏi yêu thích" testID={`delete-favorite-${item.id}`} disabled={busyId !== null} variant="outline" onPress={() => confirm(item, true)} />
              </View>
            )}
            ListFooterComponent={page > 0 || !last ? (
              <View style={styles.pagination}>
                <CustomButton title="Trang trước" testID="favorites-previous" disabled={page === 0 || busyId !== null} onPress={() => setPage(page - 1)} />
                <CustomButton title="Trang sau" testID="favorites-next" disabled={last || busyId !== null} onPress={() => setPage(page + 1)} />
              </View>
            ) : undefined}
          />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingHorizontal: 18, backgroundColor: colors.background },
  title: { color: colors.text, fontSize: 24, fontWeight: '800', marginVertical: 12 },
  card: { backgroundColor: colors.surface, padding: 16, borderRadius: 14, marginBottom: 12 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700' },
  detail: { color: colors.secondaryText, marginVertical: 6, fontVariant: ['tabular-nums'] },
  pagination: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
