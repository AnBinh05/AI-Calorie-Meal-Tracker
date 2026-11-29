import { NavigatorScreenParams } from '@react-navigation/native';
import { Meal, MealAnalysisResponse } from '../types';

export type MainTabsParamList = {
  DiaryTab: undefined;
  CameraTab: undefined;
  AnalyticsTab: undefined;
  ProfileTab: undefined;
};

export type RootStackParamList = {
  MainTabs: NavigatorScreenParams<MainTabsParamList> | undefined;
  MealReview: { date?: string; imageUri?: string; analysisResult?: MealAnalysisResponse; meal?: Meal };
  FavoriteMeals: { date: string };
  Login: undefined;
  Register: undefined;
};
