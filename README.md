# 🧠 Mental Health Score Predictor - Based on Student's Social Media Usage

A machine learning regression project that predicts a student's **Mental Health Score** (on a 3–10 scale) based on their social media usage patterns and lifestyle factors, using a scikit-learn pipeline trained on 5,000 student records.

---

**Live Demo** : https://mental-health-score-predictor-ml-8d6r.onrender.com


<img width="960" height="509" alt="image" src="https://github.com/user-attachments/assets/788d196e-bae5-4c7d-a8e5-5975b2c7e625" />


## 📌 What It Does

- **Input**: Student demographics (age, gender, country), social media usage (daily hours, phone unlocks, primary platform), and lifestyle factors (study hours, sleep hours, physical activity, stress level, academic level, purpose of social media use).
- **Output**: A predicted mental health score between 3 and 10.
- **Why it matters**: The model surfaces which lifestyle factors most strongly influence mental health — most notably, that social media overuse and phone-checking frequency are the strongest negative predictors, while sleep and study time are the strongest positive ones.
- **Use case**: Schools or wellness programs could use this kind of model to flag at-risk students based on self-reported habits, enabling earlier intervention.

---

## 📊 Dataset

- **Size**: 5,000 student records, 13 columns.
- **Data quality**: Zero missing values, zero duplicate records.

### Features

| Category | Features |
|---|---|
| Demographics | `Age`, `Gender`, `Country` (111 unique values) |
| Social media usage | `Avg_Daily_Usage_Hours`, `Daily_Unlocks`, `Most_Used_Platform` |
| Lifestyle | `Study_Hours`, `Sleep_Hours_Per_Night`, `Physical_Activity_Hours`, `Stress_Level` (ordinal: Low/Medium/High/Very High) |
| Contextual | `Academic_Level`, `Purpose_Of_Use` |
| Target | `Mental_Health_Score` (3–10, continuous) |

---

## 🔍 Exploratory Data Analysis

### Correlation with Mental Health Score

| Feature | Correlation | Direction |
|---|---|---|
| Avg Daily Usage Hours | **-0.82** | Strongest negative — more phone time, lower score |
| Daily Unlocks | -0.79 | More phone unlocks, worse score |
| Sleep Hours | **+0.77** | Strongest positive — more sleep, higher score |
| Study Hours | +0.75 | More study, better score |
| Physical Activity | +0.52 | More exercise, better score |
| Stress Level | Negative | Higher stress, lower score |

### Key visual findings
- **Score distribution**: right-skewed, concentrated in the mid-to-high range.
- **Stress vs. score**: box plot shows a clear step-wise decline in mental health as stress level increases.
- **Usage vs. score / sleep vs. score**: scatter plots confirm the strong negative (usage) and positive (sleep) linear trends seen in the correlation matrix.
- **Platform distribution**: Instagram is the most-used platform, followed by TikTok and Snapchat.

**Takeaway**: social media overuse is the single strongest negative predictor of mental health score in this dataset.

---

## 🧹 Data Cleaning & Preprocessing

- **Outlier detection**: IQR method (1.5×IQR rule) used to flag outliers; retained since they reflect real data patterns rather than errors.
- **Data correction**: negative values in `Physical_Activity_Hours` (not physically possible) clipped to 0.
- **Skewness handling**: `Study_Hours` identified as heavily right-skewed and log-transformed to normalize it before scaling; other numeric features were reasonably centered and only needed standard scaling.

---

## 🛠️ Feature Engineering

### Country grouping
`Country` originally had **111 unique values** — one-hot encoding this directly would create 110+ sparse, mostly-empty columns and add noise rather than signal.

**Solution**: grouped by frequency —
1. Kept the top 10 most frequent countries as their own categories.
2. Bucketed the remaining 101 countries into an `"Other"` category.
3. Result: **111 categories → 11 manageable categories**, preserving the general signal that country/region matters (internet access, cultural context) without overfitting to rare values.

### Encoding strategy

| Column type | Method | Reasoning |
|---|---|---|
| `Stress_Level` (ordinal) | `OrdinalEncoder` (Low→0, Medium→1, High→2, Very High→3) | Natural order exists — encoding as integers preserves it |
| `Gender`, `Academic_Level`, `Most_Used_Platform`, `Purpose_Of_Use`, `Grouped_Country` (nominal) | `OneHotEncoder` | No natural order — one-hot avoids implying false numeric relationships (e.g. Instagram ≠ "greater than" LinkedIn) |

---

## ⚙️ Preprocessing Pipeline (`ColumnTransformer`)

| Column group | Steps |
|---|---|
| Skewed numeric (`Study_Hours`) | Log transform → `StandardScaler` |
| Other numeric | `StandardScaler` |
| Ordinal (`Stress_Level`) | `OrdinalEncoder` |
| Nominal (5 columns) | `OneHotEncoder` |

All steps are wrapped in a single scikit-learn `Pipeline`, fit only on training data — preventing data leakage into the test set.

---

## 🔀 Train/Test Split

- **80/20 split** → 3,500 training samples, 1,500 test samples.
- Split performed **before** any preprocessing; transformers are fit only on training data and then applied identically to the test set.

---

## 🤖 Model Building

### Model 1 — Linear Regression (baseline)

| Metric | Score |
|---|---|
| R² | 0.82 |
| MAE | ~0.65 |
| MSE | 0.58 |

Simple, interpretable baseline assuming linear relationships between features and target.

### Model 2 — Random Forest (default parameters)

| Metric | Score |
|---|---|
| R² | 0.88 |
| MAE | ~0.52 |
| MSE | 0.38 |

An ensemble of 100 decision trees, capable of capturing non-linear patterns and naturally robust to skew and outliers — ~6% better R² than the linear baseline.

---

## 🎯 Hyperparameter Tuning

- **Method**: `RandomizedSearchCV` — 15 random parameter combinations, 5-fold cross-validation on training data.
- **Search space**:
  ```python
  n_estimators: [100, 200, 300]
  max_depth: [5, 10, 15]
  min_samples_split: [2, 5, 10]
  min_samples_leaf: [1, 2, 4]
  ```

### Results after tuning

| Metric | Score |
|---|---|
| R² (test) | **0.91** |
| R² (train) | 0.91 (near-identical to test — no overfitting) |
| MAE | **~0.45** |
| RMSE | ~0.62 |

---

## 📈 Final Model Comparison

| Metric | Linear Regression | Random Forest (Default) | Random Forest (Tuned) |
|---|---|---|---|
| Test R² | 0.82 | 0.88 | **0.91** ✅ |
| Training R² | Similar | 0.99 | 0.91 |
| MAE | 0.65 | 0.52 | **0.45** ✅ |
| RMSE | 0.76 | 0.62 | **0.62** ✅ |

**Winner: Tuned Random Forest** — 9 percentage points higher R² than the baseline, 31% lower MAE, and no signs of overfitting (training and test R² are nearly identical).

---

## 🏗️ Why a Pipeline?

The entire workflow — preprocessing and model — is wrapped in a single scikit-learn `Pipeline`:

```
Raw Input Data
    ↓
ColumnTransformer
    ├─ Log transform + scale skewed features
    ├─ Scale other numeric features
    ├─ Ordinal encode Stress_Level
    └─ One-hot encode nominal categorical features
    ↓
Random Forest Regressor
    ↓
Mental Health Score Prediction
```

**Benefits:**
- A single `.fit()` call trains preprocessing and the model together.
- A single `.predict()` call applies the exact same transformations to new data — no manual reimplementation needed.
- Deploys as one `.pkl` file instead of juggling separate transformer/model objects.
- No data leakage — preprocessing is fit only on training data.
- API-friendly — a backend just loads the pipeline and calls `.predict(raw_input)` directly.

---

## 💾 Model Deployment

The tuned Random Forest pipeline is serialized as `Mental_Health_Model.pkl`, containing both the fitted `ColumnTransformer` and the tuned Random Forest model.

```python
import joblib

model = joblib.load('Mental_Health_Model.pkl')
prediction = model.predict([[age, usage_hours, sleep, ...]])
# Output: 6.7 (predicted mental health score)
```

---

## 📋 Key Metrics Summary

| Metric | Value | Interpretation |
|---|---|---|
| Variance explained (R²) | 91% | Strong predictive power |
| Average error (MAE) | ±0.45 points | Precise on a 3–10 scale |
| Overfitting check | Train R² ≈ Test R² | Model generalizes well |
| Strongest predictor | Daily phone usage (-0.82 correlation) | Single most influential factor |
| Data quality | 100% clean | Zero missing/duplicate rows |

---

## 💡 Real-World Implications

**Mental Health ≈ Sleep + Study − Social Media Overuse**

Actionable insights from the model:
1. **Encourage sleep** — strongest positive correlation (+0.77).
2. **Limit phone/social media time** — strongest negative correlation (-0.82).
3. **Promote physical activity** — meaningful secondary positive factor (+0.52).
4. **Monitor stress levels** — strong negative effect when stress is high.

**Potential application**: schools or wellness programs could use a model like this to flag students at higher risk based on self-reported habits, enabling earlier support and intervention.

---

## 🛠️ Tech Stack

| Layer | Tools |
|---|---|
| Data handling | pandas |
| Modeling | scikit-learn (`Pipeline`, `ColumnTransformer`, `LinearRegression`, `RandomForestRegressor`, `RandomizedSearchCV`, `OrdinalEncoder`, `OneHotEncoder`, `StandardScaler`) |
| Serialization | joblib |

---
